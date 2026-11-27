from fastapi import APIRouter

from app.api.v1 import (
    analysis,
    auth,
    documents,
    knowledge_graph,
    learning,
    reports,
    search,
    sessions,
    users,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(documents.router)
api_router.include_router(search.router)
api_router.include_router(sessions.router)
api_router.include_router(analysis.router)
api_router.include_router(knowledge_graph.router)
api_router.include_router(learning.router)
api_router.include_router(reports.router)
