'use client'

import { useState, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { FileText, Layers, ChevronDown, ChevronRight, Loader2, Copy, Download, Check, Edit, Eye, Trash2, Search, Clock, Terminal, BookOpen, ArrowRight, X, Settings, History, LayoutTemplate, Sparkles, FileCode, ArrowLeft } from 'lucide-react'

// ─── Constants ───────────────────────────────────────────────────────────────

const DOC_GENERATOR_AGENT_ID = '69956c93f73b5d7f4470d3a1'
const DOC_FINALIZER_AGENT_ID = '69956c829ea5d131697dfa76'

const DOC_TYPE_LABELS: Record<string, string> = {
  api_docs: 'API Documentation',
  readme: 'README & Setup Guide',
  architecture: 'Architecture Documentation',
}

const DOC_TYPE_OPTIONS = [
  { key: 'api_docs' as const, label: 'API Docs', icon: FileText, desc: 'Endpoint documentation' },
  { key: 'readme' as const, label: 'README & Setup', icon: BookOpen, desc: 'Setup guides' },
  { key: 'architecture' as const, label: 'Architecture', icon: Layers, desc: 'System architecture' },
]

// ─── Types ───────────────────────────────────────────────────────────────────

interface HistoryItem {
  id: string
  title: string
  docType: string
  version: string
  date: string
  document: string
  wordCount: number
  summary: string
}

interface TemplateItem {
  name: string
  docType: string
  sections: string[]
  guide: string
}

// ─── Templates ───────────────────────────────────────────────────────────────

const TEMPLATES: TemplateItem[] = [
  {
    name: 'API Reference Template',
    docType: 'api_docs',
    sections: ['Endpoints', 'Parameters', 'Responses', 'Authentication', 'Errors'],
    guide: '// API Reference Template\n// Fill in the sections below with your API details:\n\n// 1. Endpoints\n// GET /api/resource - Description\n// POST /api/resource - Description\n\n// 2. Parameters\n// param_name (type, required) - Description\n\n// 3. Responses\n// 200: Success response schema\n// 400: Error response schema\n\n// 4. Authentication\n// Bearer token / API key details\n\n// 5. Error Codes\n// List of error codes and meanings',
  },
  {
    name: 'Quick Start README',
    docType: 'readme',
    sections: ['Overview', 'Installation', 'Configuration', 'Usage', 'Contributing'],
    guide: '// Quick Start README Template\n// Describe your project below:\n\n// Project Overview:\n// What does this project do?\n\n// Installation:\n// npm install / pip install steps\n\n// Configuration:\n// Environment variables, config files\n\n// Usage:\n// Code examples, CLI commands\n\n// Contributing:\n// How to contribute, PR guidelines',
  },
  {
    name: 'System Architecture',
    docType: 'architecture',
    sections: ['Overview', 'Components', 'Data Flow', 'Technology Stack', 'Deployment'],
    guide: '// System Architecture Template\n// Describe your system below:\n\n// System Overview:\n// High-level description of the system\n\n// Components:\n// List major components and their roles\n\n// Data Flow:\n// How data moves through the system\n\n// Technology Stack:\n// Languages, frameworks, databases, etc.\n\n// Deployment:\n// Infrastructure, CI/CD, hosting',
  },
  {
    name: 'REST API Guide',
    docType: 'api_docs',
    sections: ['Base URL', 'Authentication', 'Endpoints', 'Rate Limiting', 'Webhooks'],
    guide: '// REST API Guide Template\n// Fill in your API details:\n\n// Base URL:\n// https://api.example.com/v1\n\n// Authentication:\n// Method: Bearer Token / OAuth2\n\n// Endpoints:\n// GET /users - List users\n// POST /users - Create user\n// GET /users/:id - Get user\n\n// Rate Limiting:\n// 1000 requests/hour per API key\n\n// Webhooks:\n// POST callback URL, event types',
  },
  {
    name: 'Project README',
    docType: 'readme',
    sections: ['Description', 'Features', 'Prerequisites', 'Setup', 'API Reference', 'License'],
    guide: '// Project README Template\n// Describe your project:\n\n// Description:\n// What is this project? Why does it exist?\n\n// Features:\n// - Feature 1\n// - Feature 2\n\n// Prerequisites:\n// Node.js >= 18, Python >= 3.9, etc.\n\n// Setup:\n// git clone, npm install, npm run dev\n\n// API Reference:\n// Key API endpoints or module references\n\n// License:\n// MIT / Apache 2.0 / etc.',
  },
  {
    name: 'Microservices Architecture',
    docType: 'architecture',
    sections: ['Services', 'Communication', 'Database', 'Monitoring', 'Scaling'],
    guide: '// Microservices Architecture Template\n// Describe your microservices:\n\n// Services:\n// - Auth Service: handles authentication\n// - User Service: manages user data\n// - Order Service: processes orders\n\n// Communication:\n// REST/gRPC between services, message queue\n\n// Database:\n// Each service database, shared vs separate\n\n// Monitoring:\n// Logging, metrics, tracing setup\n\n// Scaling:\n// Horizontal scaling, load balancing strategy',
  },
]

// ─── Sample Data ─────────────────────────────────────────────────────────────

const SAMPLE_CODE = `export class UserService {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  async getUser(id: string): Promise<User> {
    return this.db.users.findById(id);
  }

  async createUser(data: CreateUserDTO): Promise<User> {
    const user = new User(data);
    await user.validate();
    return this.db.users.create(user);
  }

  async updateUser(id: string, data: Partial<User>): Promise<User> {
    return this.db.users.update(id, data);
  }

  async deleteUser(id: string): Promise<void> {
    await this.db.users.delete(id);
  }
}`

const SAMPLE_GENERATOR_RESULT = {
  documentation_draft: '# UserService API Documentation\n\n## Overview\nThe `UserService` class provides CRUD operations for user management, backed by a database layer.\n\n## Constructor\n```typescript\nnew UserService(db: Database)\n```\n**Parameters:**\n- `db` (Database) - The database instance for data persistence\n\n## Methods\n\n### getUser(id: string)\nRetrieves a user by their unique identifier.\n\n**Parameters:**\n| Name | Type | Required | Description |\n|------|------|----------|-------------|\n| id | string | Yes | The unique user identifier |\n\n**Returns:** `Promise<User>` - The user object\n\n### createUser(data: CreateUserDTO)\nCreates a new user with validation.\n\n**Parameters:**\n| Name | Type | Required | Description |\n|------|------|----------|-------------|\n| data | CreateUserDTO | Yes | User creation data |\n\n**Returns:** `Promise<User>` - The newly created user\n\n### updateUser(id: string, data: Partial<User>)\nPartially updates an existing user.\n\n**Returns:** `Promise<User>` - The updated user\n\n### deleteUser(id: string)\nDeletes a user by ID.\n\n**Returns:** `Promise<void>`\n\n## Error Handling\n- Throws `ValidationError` if user data is invalid\n- Throws `NotFoundError` if user ID does not exist',
  doc_type: 'API Documentation',
  template_name: 'API Reference Template',
  sections: ['Overview', 'Constructor', 'Methods', 'Parameters', 'Returns', 'Error Handling'],
  summary: 'Generated API documentation for UserService class with CRUD operations including getUser, createUser, updateUser, and deleteUser methods.',
}

const SAMPLE_FINALIZER_RESULT = {
  final_document: '# UserService API Documentation\n\n> **Version:** 1.0.0 | **Status:** Production Ready\n\n## Overview\nThe `UserService` class provides CRUD operations for user management, backed by a database layer.\n\n## Constructor\n```typescript\nnew UserService(db: Database)\n```\n**Parameters:**\n- `db` (Database) - The database instance for data persistence\n\n## Methods\n\n### getUser(id: string)\nRetrieves a user by their unique identifier.\n\n**Parameters:**\n| Name | Type | Required | Description |\n|------|------|----------|-------------|\n| id | string | Yes | The unique user identifier |\n\n**Returns:** `Promise<User>` - The user object\n\n### createUser(data: CreateUserDTO)\nCreates a new user with validation.\n\n**Parameters:**\n| Name | Type | Required | Description |\n|------|------|----------|-------------|\n| data | CreateUserDTO | Yes | User creation data |\n\n**Returns:** `Promise<User>` - The newly created user\n\n### updateUser(id: string, data: Partial<User>)\nPartially updates an existing user.\n\n**Returns:** `Promise<User>` - The updated user\n\n### deleteUser(id: string)\nDeletes a user by ID.\n\n**Returns:** `Promise<void>`\n\n## Error Handling\n- Throws `ValidationError` if user data is invalid\n- Throws `NotFoundError` if user ID does not exist\n\n---\n*Generated by DocFlow v1.0*',
  version_info: { version: '1.0.0', date: '2026-02-18', author: 'DocFlow AI' },
  formatting_changes: ['Added version badge header', 'Standardized method signatures', 'Added table formatting for parameters', 'Appended generation footer'],
  word_count: 187,
  status: 'finalized',
}

const SAMPLE_HISTORY: HistoryItem[] = [
  {
    id: '1',
    title: 'UserService API',
    docType: 'api_docs',
    version: '1.0.0',
    date: '2026-02-18T10:30:00Z',
    document: SAMPLE_FINALIZER_RESULT.final_document,
    wordCount: 187,
    summary: 'API documentation for UserService CRUD operations.',
  },
  {
    id: '2',
    title: 'Project Setup Guide',
    docType: 'readme',
    version: '0.1.0',
    date: '2026-02-17T14:00:00Z',
    document: '# Project Setup Guide\n\n## Prerequisites\n- Node.js >= 18\n- npm >= 9\n\n## Installation\n```bash\nnpm install\n```\n\n## Configuration\nCopy `.env.example` to `.env` and fill in values.\n\n## Running\n```bash\nnpm run dev\n```',
    wordCount: 42,
    summary: 'Quick start guide for project setup and configuration.',
  },
  {
    id: '3',
    title: 'System Architecture',
    docType: 'architecture',
    version: '2.0.0',
    date: '2026-02-16T09:15:00Z',
    document: '# System Architecture\n\n## Overview\nMicroservices-based architecture with event-driven communication.\n\n## Components\n- **API Gateway** - Entry point for all requests\n- **Auth Service** - JWT-based authentication\n- **User Service** - User management\n- **Notification Service** - Email and push notifications\n\n## Data Flow\n1. Client sends request to API Gateway\n2. Gateway authenticates via Auth Service\n3. Request routed to appropriate service\n4. Response aggregated and returned',
    wordCount: 78,
    summary: 'Microservices architecture documentation with components and data flow.',
  },
]

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function convertMarkdownToHtml(text: string): string {
  if (!text) return ''
  let html = text

  // Escape HTML entities first (except what we'll generate)
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  // Code blocks (```...```)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_match, _lang, code) => {
    return `<pre class="bg-secondary border border-border p-3 my-2 overflow-x-auto font-mono text-xs leading-relaxed text-secondary-foreground"><code>${code.trim()}</code></pre>`
  })

  // Tables
  html = html.replace(/^(\|.+\|)\n(\|[\s\-:|]+\|)\n((?:\|.+\|\n?)*)/gm, (_match, header, _sep, body) => {
    const headerCells = header.split('|').filter((c: string) => c.trim())
    const headerRow = headerCells.map((c: string) => `<th class="border border-border px-2 py-1 text-left text-xs font-semibold">${c.trim()}</th>`).join('')
    const bodyRows = body.trim().split('\n').map((row: string) => {
      const cells = row.split('|').filter((c: string) => c.trim())
      return `<tr>${cells.map((c: string) => `<td class="border border-border px-2 py-1 text-xs">${c.trim()}</td>`).join('')}</tr>`
    }).join('')
    return `<table class="w-full border-collapse border border-border my-2"><thead><tr>${headerRow}</tr></thead><tbody>${bodyRows}</tbody></table>`
  })

  // Headings
  html = html.replace(/^#### (.+)$/gm, '<h4 class="text-sm font-semibold mt-3 mb-1 text-foreground">$1</h4>')
  html = html.replace(/^### (.+)$/gm, '<h3 class="text-sm font-semibold mt-4 mb-1 text-foreground">$1</h3>')
  html = html.replace(/^## (.+)$/gm, '<h2 class="text-base font-semibold mt-5 mb-2 text-foreground">$1</h2>')
  html = html.replace(/^# (.+)$/gm, '<h1 class="text-lg font-bold mt-4 mb-2 text-foreground">$1</h1>')

  // Blockquotes
  html = html.replace(/^&gt; (.+)$/gm, '<blockquote class="border-l-2 border-primary pl-3 my-2 text-muted-foreground text-sm italic">$1</blockquote>')

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr class="border-border my-3" />')

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-foreground">$1</strong>')

  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>')

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="bg-secondary text-secondary-foreground px-1 py-0.5 text-xs font-mono border border-border">$1</code>')

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-primary underline hover:opacity-80">$1</a>')

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-sm leading-relaxed">$1</li>')
  html = html.replace(/^\* (.+)$/gm, '<li class="ml-4 list-disc text-sm leading-relaxed">$1</li>')

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal text-sm leading-relaxed">$1</li>')

  // Wrap consecutive <li> in <ul>
  html = html.replace(/((?:<li class="ml-4 list-disc[^>]*>.*<\/li>\n?)+)/g, '<ul class="my-1">$1</ul>')
  html = html.replace(/((?:<li class="ml-4 list-decimal[^>]*>.*<\/li>\n?)+)/g, '<ol class="my-1">$1</ol>')

  // Paragraphs (lines that aren't already HTML)
  html = html.replace(/^(?!<[a-z])((?!\s*$).+)$/gm, '<p class="text-sm leading-relaxed my-1">$1</p>')

  // Empty lines
  html = html.replace(/^\s*$/gm, '')

  return html
}

function RenderedMarkdown({ content }: { content: string }) {
  const html = convertMarkdownToHtml(content)
  return <div className="font-mono text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
}

// ─── Sidebar Nav Item ────────────────────────────────────────────────────────

function SidebarNavItem({ icon: Icon, label, active, onClick }: { icon: typeof Terminal; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-mono tracking-wider transition-colors border ${active ? 'bg-secondary border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/50'}`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{label}</span>
    </button>
  )
}

// ─── Doc Type Card Selector ──────────────────────────────────────────────────

function DocTypeCard({ icon: Icon, label, desc, active, onClick }: { icon: typeof FileText; label: string; desc: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex flex-col items-center gap-1 p-3 border text-center transition-colors font-mono ${active ? 'border-primary bg-secondary text-foreground' : 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground'}`}
    >
      <Icon className="w-5 h-5" />
      <span className="text-xs font-semibold tracking-wider">{label}</span>
      <span className="text-[10px] tracking-wide opacity-70">{desc}</span>
    </button>
  )
}

// ─── Agent Status Card ───────────────────────────────────────────────────────

function AgentStatusCard({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: DOC_GENERATOR_AGENT_ID, name: 'Documentation Generator', purpose: 'Analyzes code and generates documentation drafts' },
    { id: DOC_FINALIZER_AGENT_ID, name: 'Documentation Finalizer', purpose: 'Formats, polishes, and finalizes documentation' },
  ]
  return (
    <Card className="border border-border bg-card">
      <CardHeader className="p-3 pb-1">
        <CardTitle className="text-xs font-mono tracking-wider flex items-center gap-2">
          <Settings className="w-3 h-3" />
          AGENT STATUS
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-1 space-y-2">
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-start gap-2">
            <div className={`w-2 h-2 mt-1 shrink-0 ${activeAgentId === agent.id ? 'bg-primary animate-pulse' : 'bg-muted-foreground/50'}`} />
            <div>
              <p className="text-xs font-mono font-semibold tracking-wide">{agent.name}</p>
              <p className="text-[10px] font-mono text-muted-foreground tracking-wide">{agent.purpose}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  // Navigation
  const [activeTab, setActiveTab] = useState<'workspace' | 'history' | 'templates'>('workspace')

  // Sample data toggle
  const [sampleData, setSampleData] = useState(false)

  // Workspace state
  const [docType, setDocType] = useState<'api_docs' | 'readme' | 'architecture'>('api_docs')
  const [codeInput, setCodeInput] = useState('')
  const [projectName, setProjectName] = useState('')
  const [versionNumber, setVersionNumber] = useState('')
  const [notes, setNotes] = useState('')
  const [contextOpen, setContextOpen] = useState(false)

  // Generation state
  const [generating, setGenerating] = useState(false)
  const [generatorResult, setGeneratorResult] = useState<any>(null)
  const [editMode, setEditMode] = useState(false)
  const [editedDraft, setEditedDraft] = useState('')

  // Finalization state
  const [finalizing, setFinalizing] = useState(false)
  const [finalizerResult, setFinalizerResult] = useState<any>(null)

  // UI states
  const [copied, setCopied] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // History
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [historyFilter, setHistoryFilter] = useState('')
  const [historyTypeFilter, setHistoryTypeFilter] = useState<string>('all')
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<HistoryItem | null>(null)

  // Error
  const [error, setError] = useState<string | null>(null)

  // Load history from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('docflow_history')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          setHistory(parsed)
        }
      }
    } catch {
      // Ignore parse errors
    }
  }, [])

  // Handle sample data toggle
  useEffect(() => {
    if (sampleData) {
      setCodeInput(SAMPLE_CODE)
      setProjectName('UserService')
      setVersionNumber('1.0.0')
      setNotes('CRUD operations for user management')
      setDocType('api_docs')
      setGeneratorResult(SAMPLE_GENERATOR_RESULT)
      setEditedDraft(SAMPLE_GENERATOR_RESULT.documentation_draft)
      setFinalizerResult(SAMPLE_FINALIZER_RESULT)
      setEditMode(false)
    } else {
      setCodeInput('')
      setProjectName('')
      setVersionNumber('')
      setNotes('')
      setGeneratorResult(null)
      setEditedDraft('')
      setFinalizerResult(null)
      setEditMode(false)
      setStatusMessage(null)
      setError(null)
    }
  }, [sampleData])

  // Handlers
  const handleGenerate = useCallback(async () => {
    if (!codeInput.trim()) {
      setError('Please paste code or describe changes before generating.')
      return
    }
    setGenerating(true)
    setError(null)
    setGeneratorResult(null)
    setFinalizerResult(null)
    setStatusMessage(null)
    setActiveAgentId(DOC_GENERATOR_AGENT_ID)

    const message = `Documentation Type: ${DOC_TYPE_LABELS[docType]}\n${projectName ? `Project: ${projectName}\n` : ''}${versionNumber ? `Version: ${versionNumber}\n` : ''}${notes ? `Notes: ${notes}\n` : ''}\nCode/Changes:\n\`\`\`\n${codeInput}\n\`\`\``

    const result = await callAIAgent(message, DOC_GENERATOR_AGENT_ID)

    if (result.success && result?.response?.status === 'success') {
      const data = result.response.result
      setGeneratorResult(data)
      setEditedDraft(data?.documentation_draft || '')
      setEditMode(false)
      setStatusMessage({ text: 'Documentation draft generated successfully.', type: 'success' })
    } else {
      setError(result?.response?.message || result?.error || 'Failed to generate documentation. Please try again.')
    }
    setGenerating(false)
    setActiveAgentId(null)
  }, [codeInput, docType, projectName, versionNumber, notes])

  const handleFinalize = useCallback(async () => {
    const draftToFinalize = editMode ? editedDraft : (generatorResult?.documentation_draft || '')
    if (!draftToFinalize.trim()) return

    setFinalizing(true)
    setError(null)
    setStatusMessage(null)
    setActiveAgentId(DOC_FINALIZER_AGENT_ID)

    const message = `Finalize this documentation draft:\n${projectName ? `Project: ${projectName}\n` : ''}${versionNumber ? `Version: ${versionNumber}\n` : ''}\nDraft:\n${draftToFinalize}`

    const result = await callAIAgent(message, DOC_FINALIZER_AGENT_ID)

    if (result.success && result?.response?.status === 'success') {
      const data = result.response.result
      setFinalizerResult(data)
      setStatusMessage({ text: 'Documentation finalized and ready for export.', type: 'success' })

      const newItem: HistoryItem = {
        id: Date.now().toString(),
        title: projectName || `${DOC_TYPE_LABELS[docType] || docType} Doc`,
        docType,
        version: data?.version_info?.version || versionNumber || '1.0',
        date: new Date().toISOString(),
        document: data?.final_document || '',
        wordCount: data?.word_count || 0,
        summary: generatorResult?.summary || '',
      }
      setHistory((prev) => {
        const updated = [newItem, ...prev]
        try {
          localStorage.setItem('docflow_history', JSON.stringify(updated))
        } catch {
          // Storage full or blocked
        }
        return updated
      })
    } else {
      setError(result?.response?.message || result?.error || 'Failed to finalize documentation. Please try again.')
    }
    setFinalizing(false)
    setActiveAgentId(null)
  }, [editMode, editedDraft, generatorResult, projectName, versionNumber, docType])

  const handleCopy = useCallback(async (text: string) => {
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(true)
      setStatusMessage({ text: 'Copied to clipboard!', type: 'success' })
      setTimeout(() => {
        setCopied(false)
        setStatusMessage(null)
      }, 2000)
    }
  }, [])

  const handleDownload = useCallback((content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setStatusMessage({ text: `Downloaded ${filename}`, type: 'success' })
    setTimeout(() => setStatusMessage(null), 2000)
  }, [])

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => {
      const updated = prev.filter((item) => item.id !== id)
      try {
        localStorage.setItem('docflow_history', JSON.stringify(updated))
      } catch {
        // Storage full or blocked
      }
      return updated
    })
    if (selectedHistoryItem?.id === id) {
      setSelectedHistoryItem(null)
    }
  }, [selectedHistoryItem])

  const handleOpenInWorkspace = useCallback((item: HistoryItem) => {
    setCodeInput('')
    setProjectName(item.title)
    setVersionNumber(item.version)
    setDocType(item.docType as 'api_docs' | 'readme' | 'architecture')
    setGeneratorResult({
      documentation_draft: item.document,
      doc_type: DOC_TYPE_LABELS[item.docType] || item.docType,
      template_name: '',
      sections: [],
      summary: item.summary,
    })
    setEditedDraft(item.document)
    setFinalizerResult(null)
    setEditMode(false)
    setActiveTab('workspace')
    setSelectedHistoryItem(null)
  }, [])

  const handleUseTemplate = useCallback((template: TemplateItem) => {
    setCodeInput(template.guide)
    setDocType(template.docType as 'api_docs' | 'readme' | 'architecture')
    setProjectName('')
    setVersionNumber('')
    setNotes('')
    setGeneratorResult(null)
    setFinalizerResult(null)
    setEditMode(false)
    setActiveTab('workspace')
  }, [])

  // Filtered history
  const filteredHistory = history.filter((item) => {
    const matchesSearch = !historyFilter || item.title.toLowerCase().includes(historyFilter.toLowerCase()) || item.summary.toLowerCase().includes(historyFilter.toLowerCase())
    const matchesType = historyTypeFilter === 'all' || item.docType === historyTypeFilter
    return matchesSearch && matchesType
  })

  // Display history (sample or real)
  const displayHistory = sampleData && history.length === 0 ? SAMPLE_HISTORY : filteredHistory

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-screen bg-background text-foreground font-mono overflow-hidden">
      {/* Sidebar */}
      <div className="w-60 shrink-0 border-r border-border bg-card flex flex-col">
        {/* Logo */}
        <div className="p-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-primary" />
            <span className="text-sm font-bold tracking-widest" style={{ textShadow: '0 0 10px hsl(40 100% 50% / 0.3)' }}>DocFlow</span>
            <Badge variant="outline" className="text-[9px] px-1 py-0 font-mono tracking-wider border-primary/50 text-primary">v1.0</Badge>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1 tracking-wide">Technical Documentation Agent</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-2 space-y-1">
          <SidebarNavItem icon={Terminal} label="WORKSPACE" active={activeTab === 'workspace'} onClick={() => setActiveTab('workspace')} />
          <SidebarNavItem icon={History} label="HISTORY" active={activeTab === 'history'} onClick={() => setActiveTab('history')} />
          <SidebarNavItem icon={LayoutTemplate} label="TEMPLATES" active={activeTab === 'templates'} onClick={() => setActiveTab('templates')} />
        </nav>

        {/* Agent Status */}
        <div className="p-2">
          <AgentStatusCard activeAgentId={activeAgentId} />
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-border">
          <p className="text-[9px] text-muted-foreground tracking-widest text-center">POWERED BY LYZR</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <div className="h-10 border-b border-border flex items-center justify-between px-4 bg-card shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono tracking-wider text-muted-foreground">{activeTab === 'workspace' ? '> WORKSPACE' : activeTab === 'history' ? '> HISTORY' : '> TEMPLATES'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="sample-toggle" className="text-[10px] font-mono tracking-wider text-muted-foreground cursor-pointer">Sample Data</Label>
            <Switch id="sample-toggle" checked={sampleData} onCheckedChange={setSampleData} className="scale-75" />
          </div>
        </div>

        {/* Status Messages */}
        {statusMessage && (
          <div className={`px-4 py-2 text-xs font-mono tracking-wide border-b flex items-center justify-between ${statusMessage.type === 'success' ? 'border-green-800 bg-green-950/50 text-green-400' : 'border-red-800 bg-red-950/50 text-red-400'}`}>
            <span>{statusMessage.text}</span>
            <button onClick={() => setStatusMessage(null)} className="hover:opacity-70">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
        {error && (
          <div className="px-4 py-2 text-xs font-mono tracking-wide border-b border-red-800 bg-red-950/50 text-red-400 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="hover:opacity-70">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-hidden">
          {/* ───── WORKSPACE ───── */}
          {activeTab === 'workspace' && (
            <div className="flex h-full">
              {/* Left Column - Input */}
              <div className="w-1/2 border-r border-border flex flex-col overflow-hidden">
                <ScrollArea className="flex-1">
                  <div className="p-4 space-y-4">
                    {/* Doc Type Selector */}
                    <div>
                      <label className="text-[10px] font-mono tracking-widest text-muted-foreground mb-2 block">DOC TYPE</label>
                      <div className="flex gap-2">
                        {DOC_TYPE_OPTIONS.map((opt) => (
                          <DocTypeCard key={opt.key} icon={opt.icon} label={opt.label} desc={opt.desc} active={docType === opt.key} onClick={() => setDocType(opt.key)} />
                        ))}
                      </div>
                    </div>

                    {/* Code Input */}
                    <div>
                      <label className="text-[10px] font-mono tracking-widest text-muted-foreground mb-2 block">CODE INPUT</label>
                      <Textarea
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        placeholder="// Paste your code or describe code changes here..."
                        className="min-h-[280px] font-mono text-xs tracking-wide bg-card border-border text-foreground placeholder:text-muted-foreground resize-y"
                        rows={14}
                      />
                    </div>

                    {/* Context Fields */}
                    <Collapsible open={contextOpen} onOpenChange={setContextOpen}>
                      <CollapsibleTrigger asChild>
                        <button className="flex items-center gap-2 text-[10px] font-mono tracking-widest text-muted-foreground hover:text-foreground transition-colors w-full">
                          {contextOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                          CONTEXT FIELDS
                        </button>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="space-y-3 pt-3">
                        <div>
                          <Label className="text-[10px] font-mono tracking-widest text-muted-foreground mb-1 block">PROJECT NAME</Label>
                          <Input
                            value={projectName}
                            onChange={(e) => setProjectName(e.target.value)}
                            placeholder="my-project"
                            className="font-mono text-xs tracking-wide bg-card border-border text-foreground placeholder:text-muted-foreground"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] font-mono tracking-widest text-muted-foreground mb-1 block">VERSION</Label>
                          <Input
                            value={versionNumber}
                            onChange={(e) => setVersionNumber(e.target.value)}
                            placeholder="1.0.0"
                            className="font-mono text-xs tracking-wide bg-card border-border text-foreground placeholder:text-muted-foreground"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] font-mono tracking-widest text-muted-foreground mb-1 block">NOTES</Label>
                          <Textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Additional context..."
                            rows={3}
                            className="font-mono text-xs tracking-wide bg-card border-border text-foreground placeholder:text-muted-foreground"
                          />
                        </div>
                      </CollapsibleContent>
                    </Collapsible>

                    {/* Generate Button */}
                    <Button
                      onClick={handleGenerate}
                      disabled={generating || !codeInput.trim()}
                      className="w-full font-mono text-xs tracking-widest h-10"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          GENERATING...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 mr-2" />
                          GENERATE DOCUMENTATION
                        </>
                      )}
                    </Button>
                  </div>
                </ScrollArea>
              </div>

              {/* Right Column - Output/Review */}
              <div className="w-1/2 flex flex-col overflow-hidden">
                <ScrollArea className="flex-1">
                  <div className="p-4">
                    {/* Empty State */}
                    {!generating && !generatorResult && !finalizerResult && (
                      <div className="flex flex-col items-center justify-center h-[500px] text-center">
                        <FileCode className="w-12 h-12 text-muted-foreground/30 mb-4" />
                        <p className="text-sm font-mono tracking-wider text-muted-foreground mb-2">No documentation generated yet</p>
                        <p className="text-xs font-mono tracking-wide text-muted-foreground/60 flex items-center gap-2">
                          <ArrowLeft className="w-4 h-4" />
                          Paste code or describe changes to get started
                        </p>
                      </div>
                    )}

                    {/* Loading State */}
                    {generating && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 mb-4">
                          <Loader2 className="w-4 h-4 animate-spin text-primary" />
                          <span className="text-xs font-mono tracking-wider text-primary">Analyzing code...</span>
                        </div>
                        <Skeleton className="h-6 w-48 bg-muted" />
                        <Skeleton className="h-4 w-full bg-muted" />
                        <Skeleton className="h-4 w-3/4 bg-muted" />
                        <Skeleton className="h-20 w-full bg-muted" />
                        <Skeleton className="h-4 w-full bg-muted" />
                        <Skeleton className="h-4 w-5/6 bg-muted" />
                        <Skeleton className="h-16 w-full bg-muted" />
                        <Skeleton className="h-4 w-2/3 bg-muted" />
                      </div>
                    )}

                    {/* Draft View */}
                    {!generating && generatorResult && !finalizerResult && (
                      <div className="space-y-3">
                        {/* Header */}
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className="text-[10px] font-mono tracking-wider border-primary text-primary">{generatorResult?.doc_type || DOC_TYPE_LABELS[docType]}</Badge>
                            {generatorResult?.template_name && (
                              <Badge variant="secondary" className="text-[10px] font-mono tracking-wider">{generatorResult.template_name}</Badge>
                            )}
                            {Array.isArray(generatorResult?.sections) && generatorResult.sections.length > 0 && (
                              <Badge variant="secondary" className="text-[10px] font-mono tracking-wider">{generatorResult.sections.length} sections</Badge>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditMode(!editMode)}
                            className="text-[10px] font-mono tracking-wider h-7 px-2"
                          >
                            {editMode ? <><Eye className="w-3 h-3 mr-1" />PREVIEW</> : <><Edit className="w-3 h-3 mr-1" />EDIT</>}
                          </Button>
                        </div>

                        {/* Summary */}
                        {generatorResult?.summary && (
                          <div className="border border-border bg-secondary/30 p-3">
                            <p className="text-[10px] font-mono tracking-widest text-muted-foreground mb-1">SUMMARY</p>
                            <p className="text-xs font-mono tracking-wide leading-relaxed">{generatorResult.summary}</p>
                          </div>
                        )}

                        {/* Sections list */}
                        {Array.isArray(generatorResult?.sections) && generatorResult.sections.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {generatorResult.sections.map((section: string, idx: number) => (
                              <Badge key={idx} variant="outline" className="text-[9px] font-mono tracking-wider border-border text-muted-foreground">{section}</Badge>
                            ))}
                          </div>
                        )}

                        <Separator className="bg-border" />

                        {/* Content */}
                        {editMode ? (
                          <Textarea
                            value={editedDraft}
                            onChange={(e) => setEditedDraft(e.target.value)}
                            className="min-h-[400px] font-mono text-xs tracking-wide bg-card border-border text-foreground resize-y"
                          />
                        ) : (
                          <div className="border border-border bg-card/50 p-4">
                            <RenderedMarkdown content={generatorResult?.documentation_draft || ''} />
                          </div>
                        )}

                        {/* Finalize Button */}
                        <Button
                          onClick={handleFinalize}
                          disabled={finalizing}
                          className="w-full font-mono text-xs tracking-widest h-10"
                        >
                          {finalizing ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              FINALIZING...
                            </>
                          ) : (
                            <>
                              <ArrowRight className="w-4 h-4 mr-2" />
                              FINALIZE & EXPORT
                            </>
                          )}
                        </Button>
                      </div>
                    )}

                    {/* Finalized View */}
                    {!generating && finalizerResult && (
                      <div className="space-y-3">
                        {/* Status Bar */}
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge className="text-[10px] font-mono tracking-wider bg-primary text-primary-foreground">{finalizerResult?.status || 'finalized'}</Badge>
                            {(finalizerResult?.word_count ?? 0) > 0 && (
                              <Badge variant="outline" className="text-[10px] font-mono tracking-wider border-border">{finalizerResult.word_count} words</Badge>
                            )}
                          </div>
                        </div>

                        {/* Version Info */}
                        {finalizerResult?.version_info && (
                          <div className="border border-border bg-secondary/30 p-3 flex items-center gap-4 flex-wrap">
                            <div>
                              <span className="text-[9px] font-mono tracking-widest text-muted-foreground">VERSION</span>
                              <p className="text-xs font-mono tracking-wide font-semibold">{finalizerResult.version_info?.version ?? '-'}</p>
                            </div>
                            <Separator orientation="vertical" className="h-8 bg-border" />
                            <div>
                              <span className="text-[9px] font-mono tracking-widest text-muted-foreground">DATE</span>
                              <p className="text-xs font-mono tracking-wide font-semibold">{finalizerResult.version_info?.date ?? '-'}</p>
                            </div>
                            <Separator orientation="vertical" className="h-8 bg-border" />
                            <div>
                              <span className="text-[9px] font-mono tracking-widest text-muted-foreground">AUTHOR</span>
                              <p className="text-xs font-mono tracking-wide font-semibold">{finalizerResult.version_info?.author ?? '-'}</p>
                            </div>
                          </div>
                        )}

                        {/* Formatting Changes */}
                        {Array.isArray(finalizerResult?.formatting_changes) && finalizerResult.formatting_changes.length > 0 && (
                          <Collapsible>
                            <CollapsibleTrigger asChild>
                              <button className="flex items-center gap-2 text-[10px] font-mono tracking-widest text-muted-foreground hover:text-foreground transition-colors">
                                <ChevronRight className="w-3 h-3" />
                                FORMATTING CHANGES ({finalizerResult.formatting_changes.length})
                              </button>
                            </CollapsibleTrigger>
                            <CollapsibleContent className="pt-2">
                              <ul className="space-y-1">
                                {finalizerResult.formatting_changes.map((change: string, idx: number) => (
                                  <li key={idx} className="text-xs font-mono tracking-wide text-muted-foreground flex items-start gap-2">
                                    <Check className="w-3 h-3 mt-0.5 text-primary shrink-0" />
                                    {change}
                                  </li>
                                ))}
                              </ul>
                            </CollapsibleContent>
                          </Collapsible>
                        )}

                        <Separator className="bg-border" />

                        {/* Final Document */}
                        <div className="border border-border bg-card/50 p-4">
                          <RenderedMarkdown content={finalizerResult?.final_document || ''} />
                        </div>

                        {/* Export Bar */}
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            onClick={() => handleCopy(finalizerResult?.final_document || '')}
                            disabled={!finalizerResult?.final_document}
                            className="flex-1 font-mono text-xs tracking-widest h-9"
                          >
                            {copied ? <Check className="w-3 h-3 mr-2" /> : <Copy className="w-3 h-3 mr-2" />}
                            {copied ? 'COPIED!' : 'COPY TO CLIPBOARD'}
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => handleDownload(finalizerResult?.final_document || '', `${projectName || 'documentation'}.md`)}
                            disabled={!finalizerResult?.final_document}
                            className="flex-1 font-mono text-xs tracking-widest h-9"
                          >
                            <Download className="w-3 h-3 mr-2" />
                            DOWNLOAD .MD
                          </Button>
                        </div>

                        {/* Back to draft button */}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setFinalizerResult(null)}
                          className="w-full font-mono text-[10px] tracking-widest h-7 text-muted-foreground"
                        >
                          <ArrowLeft className="w-3 h-3 mr-1" />
                          BACK TO DRAFT
                        </Button>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          )}

          {/* ───── HISTORY ───── */}
          {activeTab === 'history' && (
            <div className="flex h-full">
              {/* History List */}
              <div className={`${selectedHistoryItem ? 'w-1/2 border-r border-border' : 'w-full'} flex flex-col overflow-hidden`}>
                {/* Filter Bar */}
                <div className="p-3 border-b border-border flex items-center gap-2 shrink-0">
                  <div className="relative flex-1">
                    <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={historyFilter}
                      onChange={(e) => setHistoryFilter(e.target.value)}
                      placeholder="Search docs..."
                      className="pl-7 h-8 font-mono text-xs tracking-wide bg-card border-border text-foreground placeholder:text-muted-foreground"
                    />
                  </div>
                  <Select value={historyTypeFilter} onValueChange={setHistoryTypeFilter}>
                    <SelectTrigger className="w-36 h-8 font-mono text-xs tracking-wide bg-card border-border">
                      <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent className="font-mono text-xs">
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="api_docs">API Docs</SelectItem>
                      <SelectItem value="readme">README</SelectItem>
                      <SelectItem value="architecture">Architecture</SelectItem>
                    </SelectContent>
                  </Select>
                  {(historyFilter || historyTypeFilter !== 'all') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => { setHistoryFilter(''); setHistoryTypeFilter('all') }}
                      className="h-8 px-2 font-mono text-[10px] tracking-wider"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  )}
                </div>

                <ScrollArea className="flex-1">
                  <div className="p-3 space-y-2">
                    {displayHistory.length === 0 && (
                      <div className="flex flex-col items-center justify-center py-20 text-center">
                        <History className="w-10 h-10 text-muted-foreground/30 mb-3" />
                        <p className="text-xs font-mono tracking-wider text-muted-foreground mb-3">No documents yet</p>
                        <p className="text-[10px] font-mono tracking-wide text-muted-foreground/60 mb-4">Generate your first documentation in the Workspace.</p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveTab('workspace')}
                          className="font-mono text-xs tracking-widest h-8"
                        >
                          <Terminal className="w-3 h-3 mr-2" />
                          GO TO WORKSPACE
                        </Button>
                      </div>
                    )}

                    {displayHistory.map((item) => (
                      <Card
                        key={item.id}
                        className={`border bg-card cursor-pointer transition-colors hover:border-primary/50 ${selectedHistoryItem?.id === item.id ? 'border-primary' : 'border-border'}`}
                        onClick={() => setSelectedHistoryItem(item)}
                      >
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex-1 min-w-0">
                              <h3 className="text-xs font-mono font-semibold tracking-wider truncate">{item.title}</h3>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Badge variant="outline" className="text-[9px] font-mono tracking-wider border-primary/50 text-primary">{DOC_TYPE_LABELS[item.docType] || item.docType}</Badge>
                              <Badge variant="secondary" className="text-[9px] font-mono tracking-wider">v{item.version}</Badge>
                            </div>
                          </div>
                          <p className="text-[10px] font-mono text-muted-foreground tracking-wide line-clamp-2 mb-2">{item.summary || (item.document ? item.document.slice(0, 150) : 'No preview available')}</p>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-mono text-muted-foreground/60 tracking-wider flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(item.date).toLocaleDateString()}
                            </span>
                            {item.wordCount > 0 && (
                              <span className="text-[9px] font-mono text-muted-foreground/60 tracking-wider">{item.wordCount} words</span>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {/* Selected History Detail */}
              {selectedHistoryItem && (
                <div className="w-1/2 flex flex-col overflow-hidden">
                  {/* Detail Header */}
                  <div className="p-3 border-b border-border flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <h3 className="text-xs font-mono font-semibold tracking-wider truncate">{selectedHistoryItem.title}</h3>
                      <Badge variant="outline" className="text-[9px] font-mono tracking-wider border-primary/50 text-primary shrink-0">{DOC_TYPE_LABELS[selectedHistoryItem.docType] || selectedHistoryItem.docType}</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedHistoryItem(null)}
                      className="h-7 px-2"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>

                  {/* Action bar */}
                  <div className="p-2 border-b border-border flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenInWorkspace(selectedHistoryItem)}
                      className="font-mono text-[10px] tracking-widest h-7 px-2"
                    >
                      <Terminal className="w-3 h-3 mr-1" />
                      OPEN IN WORKSPACE
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownload(selectedHistoryItem.document, `${selectedHistoryItem.title}.md`)}
                      className="font-mono text-[10px] tracking-widest h-7 px-2"
                    >
                      <Download className="w-3 h-3 mr-1" />
                      EXPORT
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(selectedHistoryItem.document)}
                      className="font-mono text-[10px] tracking-widest h-7 px-2"
                    >
                      {copied ? <Check className="w-3 h-3 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
                      {copied ? 'COPIED' : 'COPY'}
                    </Button>
                    {!sampleData && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteHistory(selectedHistoryItem.id)}
                        className="font-mono text-[10px] tracking-widest h-7 px-2 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        DELETE
                      </Button>
                    )}
                  </div>

                  {/* Document Content */}
                  <ScrollArea className="flex-1">
                    <div className="p-4">
                      <div className="border border-border bg-card/50 p-4">
                        <RenderedMarkdown content={selectedHistoryItem.document} />
                      </div>
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>
          )}

          {/* ───── TEMPLATES ───── */}
          {activeTab === 'templates' && (
            <ScrollArea className="h-full">
              <div className="p-4">
                <div className="mb-4">
                  <p className="text-xs font-mono tracking-wider text-muted-foreground">Select a template to pre-fill the workspace with a documentation structure.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {TEMPLATES.map((template, idx) => (
                    <Card key={idx} className="border border-border bg-card hover:border-primary/50 transition-colors">
                      <CardHeader className="p-3 pb-2">
                        <div className="flex items-center justify-between mb-1">
                          <CardTitle className="text-xs font-mono font-semibold tracking-wider">{template.name}</CardTitle>
                        </div>
                        <Badge variant="outline" className="text-[9px] font-mono tracking-wider border-primary/50 text-primary w-fit">{DOC_TYPE_LABELS[template.docType] || template.docType}</Badge>
                      </CardHeader>
                      <CardContent className="p-3 pt-0">
                        <div className="space-y-1 mb-3">
                          {template.sections.map((section, sIdx) => (
                            <div key={sIdx} className="flex items-center gap-2 text-[10px] font-mono tracking-wide text-muted-foreground">
                              <ChevronRight className="w-3 h-3 text-primary/50 shrink-0" />
                              {section}
                            </div>
                          ))}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleUseTemplate(template)}
                          className="w-full font-mono text-[10px] tracking-widest h-7"
                        >
                          <LayoutTemplate className="w-3 h-3 mr-1" />
                          USE TEMPLATE
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  )
}
