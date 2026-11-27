import math
import uuid
from fastapi import status
import networkx as nx
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.ai.gemini_provider import get_ai_provider
from app.ai.prompts import BASE_SAFETY_PREAMBLE, format_untrusted_chunks
from app.core.exceptions import KnowflowException
from app.models.graph import GraphNode, GraphRelationship
from app.schemas.analysis import GraphEdgeOut, GraphNodeOut, KnowledgeGraphResponse
from app.services.retrieval_service import load_owned_documents_and_chunks
from app.services.session_service import get_owned_session


class _ExtractedNode(BaseModel):
    label: str
    description: str
    node_type: str = "Concept"
    source_reference: str = ""


class _ExtractedEdge(BaseModel):
    source_label: str
    target_label: str
    relationship_type: str
    description: str = ""
    confidence: float = Field(default=0.75, ge=0.0, le=1.0)


class _GraphExtractionOutput(BaseModel):
    nodes: list[_ExtractedNode] = Field(default_factory=list)
    edges: list[_ExtractedEdge] = Field(default_factory=list)


def _normalize_label(label: str) -> str:
    return " ".join(label.strip().split()).lower()


async def build_knowledge_graph(
    db: Session,
    user_id: uuid.UUID,
    session_id: uuid.UUID,
    document_ids: list[uuid.UUID],
) -> KnowledgeGraphResponse:
    get_owned_session(db, session_id, user_id)
    _docs, chunks = load_owned_documents_and_chunks(db, user_id, document_ids, max_chunks=20)

    prompt = (
        "Extract a structured concept knowledge graph from the source excerpts.\n"
        "Identify 6 to 14 key concepts, systems, methods, or findings as nodes, and meaningful directed "
        "relationships (e.g., ENABLES, DEPENDS_ON, CONTRASTS_WITH, MEASURED_BY, PRODUCES) as edges.\n"
        "Every edge source_label and target_label must match a node label in your nodes list.\n\n"
        f"Source Excerpts:\n{format_untrusted_chunks(chunks)}"
    )

    provider = get_ai_provider()
    extracted, _ = await provider.generate_structured_output(
        prompt=prompt,
        schema=_GraphExtractionOutput,
        system_instruction=BASE_SAFETY_PREAMBLE,
    )

    # Deduplicate nodes and construct a validated NetworkX graph for layout calculation
    graph = nx.DiGraph()
    label_to_node_data: dict[str, _ExtractedNode] = {}
    for n in extracted.nodes:
        norm = _normalize_label(n.label)
        if not norm or norm in label_to_node_data:
            continue
        label_to_node_data[norm] = n
        graph.add_node(norm)

    valid_edges: list[tuple[str, str, _ExtractedEdge]] = []
    seen_edges: set[tuple[str, str, str]] = set()
    for e in extracted.edges:
        src_norm = _normalize_label(e.source_label)
        tgt_norm = _normalize_label(e.target_label)
        if src_norm == tgt_norm or src_norm not in label_to_node_data or tgt_norm not in label_to_node_data:
            continue
        rel_type = e.relationship_type.strip().upper().replace(" ", "_")[:64] or "RELATES_TO"
        sig = (src_norm, tgt_norm, rel_type)
        if sig in seen_edges:
            continue
        seen_edges.add(sig)
        graph.add_edge(src_norm, tgt_norm, relationship_type=rel_type)
        valid_edges.append((src_norm, tgt_norm, e))

    # Compute deterministic 2D + 3D spatial layout using NetworkX spring layout
    if len(graph.nodes) > 0:
        pos_2d = nx.spring_layout(graph, seed=42, scale=4.2)
    else:
        pos_2d = {}

    # Replace previous graph artifacts for this owned session cleanly
    db.execute(
        delete(GraphRelationship).where(
            GraphRelationship.session_id == session_id,
            GraphRelationship.user_id == user_id,
        )
    )
    db.execute(
        delete(GraphNode).where(
            GraphNode.session_id == session_id,
            GraphNode.user_id == user_id,
        )
    )
    db.flush()

    persisted_nodes: dict[str, GraphNode] = {}
    total_nodes = max(1, len(label_to_node_data))
    for idx, (norm, n) in enumerate(label_to_node_data.items()):
        xy = pos_2d.get(norm, (0.0, 0.0))
        z_coord = round(math.sin(idx * 1.3) * 1.8, 3)
        node = GraphNode(
            user_id=user_id,
            session_id=session_id,
            label=n.label.strip()[:200],
            description=n.description.strip(),
            node_type=n.node_type.strip()[:64] or "Concept",
            source_reference=n.source_reference.strip()[:255],
            position_json={
                "x": round(float(xy[0]), 3),
                "y": round(float(xy[1]), 3),
                "z": z_coord,
                "degree": int(graph.degree(norm)) if norm in graph else 0,
                "index": idx,
                "total": total_nodes,
            },
        )
        db.add(node)
        persisted_nodes[norm] = node

    db.flush()

    persisted_edges: list[GraphRelationship] = []
    for src_norm, tgt_norm, e in valid_edges:
        src_node = persisted_nodes[src_norm]
        tgt_node = persisted_nodes[tgt_norm]
        # Verify both endpoints belong to the same user and session
        if src_node.user_id != user_id or tgt_node.user_id != user_id:
            continue
        rel = GraphRelationship(
            user_id=user_id,
            session_id=session_id,
            source_node_id=src_node.id,
            target_node_id=tgt_node.id,
            relationship_type=e.relationship_type.strip().upper().replace(" ", "_")[:64] or "RELATES_TO",
            description=e.description.strip(),
            confidence=round(min(1.0, max(0.0, e.confidence)), 2),
        )
        db.add(rel)
        persisted_edges.append(rel)

    db.commit()

    return KnowledgeGraphResponse(
        session_id=session_id,
        nodes=[
            GraphNodeOut(
                id=str(n.id),
                label=n.label,
                description=n.description,
                node_type=n.node_type,
                source_reference=n.source_reference,
                position=n.position_json,
            )
            for n in persisted_nodes.values()
        ],
        edges=[
            GraphEdgeOut(
                id=str(r.id),
                source_node_id=str(r.source_node_id),
                target_node_id=str(r.target_node_id),
                relationship_type=r.relationship_type,
                description=r.description,
                confidence=r.confidence,
            )
            for r in persisted_edges
        ],
    )


def get_session_graph(
    db: Session,
    user_id: uuid.UUID,
    session_id: uuid.UUID,
) -> KnowledgeGraphResponse:
    get_owned_session(db, session_id, user_id)
    nodes = list(
        db.scalars(
            select(GraphNode).where(
                GraphNode.session_id == session_id,
                GraphNode.user_id == user_id,
            )
        ).all()
    )
    edges = list(
        db.scalars(
            select(GraphRelationship).where(
                GraphRelationship.session_id == session_id,
                GraphRelationship.user_id == user_id,
            )
        ).all()
    )
    return KnowledgeGraphResponse(
        session_id=session_id,
        nodes=[
            GraphNodeOut(
                id=str(n.id),
                label=n.label,
                description=n.description,
                node_type=n.node_type,
                source_reference=n.source_reference,
                position=n.position_json,
            )
            for n in nodes
        ],
        edges=[
            GraphEdgeOut(
                id=str(r.id),
                source_node_id=str(r.source_node_id),
                target_node_id=str(r.target_node_id),
                relationship_type=r.relationship_type,
                description=r.description,
                confidence=r.confidence,
            )
            for r in edges
        ],
    )


def get_graph_node_detail(
    db: Session,
    user_id: uuid.UUID,
    session_id: uuid.UUID,
    node_id: uuid.UUID,
) -> dict:
    get_owned_session(db, session_id, user_id)
    node = db.scalar(
        select(GraphNode).where(
            GraphNode.id == node_id,
            GraphNode.session_id == session_id,
            GraphNode.user_id == user_id,
        )
    )
    if not node:
        raise KnowflowException(
            code="GRAPH_NODE_NOT_FOUND",
            message="Graph node not found or access denied.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    neighbors = list(
        db.scalars(
            select(GraphRelationship).where(
                GraphRelationship.session_id == session_id,
                GraphRelationship.user_id == user_id,
                (GraphRelationship.source_node_id == node.id) | (GraphRelationship.target_node_id == node.id),
            )
        ).all()
    )
    return {
        "node": GraphNodeOut(
            id=str(node.id),
            label=node.label,
            description=node.description,
            node_type=node.node_type,
            source_reference=node.source_reference,
            position=node.position_json,
        ),
        "relationships": [
            GraphEdgeOut(
                id=str(r.id),
                source_node_id=str(r.source_node_id),
                target_node_id=str(r.target_node_id),
                relationship_type=r.relationship_type,
                description=r.description,
                confidence=r.confidence,
            )
            for r in neighbors
        ],
    }
