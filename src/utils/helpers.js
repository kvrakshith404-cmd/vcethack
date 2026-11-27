/**
 * Shared UI and formatting helpers.
 */

import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BookMarked,
  BookOpen,
  Bookmark,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Cpu,
  Edit3,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  GitBranch,
  GitCompare,
  GitFork,
  Globe,
  HelpCircle,
  History,
  Info,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Link2,
  ListChecks,
  Maximize2,
  Menu,
  MessageSquarePlus,
  Moon,
  Network,
  Orbit,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  Trash2,
  UploadCloud,
  User,
  Workflow,
  X,
  Zap,
  createElement,
} from 'lucide';

const ICON_MAP = {
  'alert-triangle': AlertTriangle,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  'book-marked': BookMarked,
  'book-open': BookOpen,
  bookmark: Bookmark,
  brain: Brain,
  check: Check,
  'check-circle': CheckCircle2,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  compass: Compass,
  cpu: Cpu,
  edit: Edit3,
  file: File,
  'file-image': FileImage,
  'file-spreadsheet': FileSpreadsheet,
  'file-text': FileText,
  filter: Filter,
  'folder-open': FolderOpen,
  'git-branch': GitBranch,
  'git-compare': GitCompare,
  'git-fork': GitFork,
  globe: Globe,
  'help-circle': HelpCircle,
  history: History,
  info: Info,
  layers: Layers,
  'layout-dashboard': LayoutDashboard,
  lightbulb: Lightbulb,
  'link-2': Link2,
  'list-checks': ListChecks,
  maximize: Maximize2,
  menu: Menu,
  'message-square-plus': MessageSquarePlus,
  moon: Moon,
  network: Network,
  orbit: Orbit,
  'panel-left-close': PanelLeftClose,
  'panel-left-open': PanelLeftOpen,
  'panel-right-close': PanelRightClose,
  'panel-right-open': PanelRightOpen,
  paperclip: Paperclip,
  plus: Plus,
  'rotate-ccw': RotateCcw,
  save: Save,
  scale: Scale,
  search: Search,
  settings: Settings,
  'shield-check': ShieldCheck,
  sliders: SlidersHorizontal,
  sparkles: Sparkles,
  sun: Sun,
  target: Target,
  trash: Trash2,
  'upload-cloud': UploadCloud,
  user: User,
  workflow: Workflow,
  x: X,
  zap: Zap,
};

export function icon(name, size = 16, className = '') {
  const iconNode = ICON_MAP[name] || FileText;
  const el = createElement(iconNode, {
    width: size,
    height: size,
    'stroke-width': 1.85,
    class: `kf-icon ${className}`.trim(),
    'aria-hidden': 'true',
  });
  return el.outerHTML;
}

export function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function uid(prefix = 'kf') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatDateShort(isoString) {
  if (!isoString) return 'Today';
  try {
    const date = new Date(isoString);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Today';
  }
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDateShort(isoString);
}
