import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  Activity, ArrowRight, BrainCircuit, CheckCircle2, CircleAlert, Clock3,
  FileCheck2, FileSearch, Fingerprint, FlaskConical, LayoutDashboard,
  Menu, Network, Search, ShieldCheck, Sparkles, X, Zap
} from 'lucide-react'

type Decision = 'eligible' | 'ineligible' | 'insufficient_info'
type Document = { id: string; type: string; content: string; status?: string; data?: Record<string, unknown> }
type Result = { case_id: string; decision: Decision; evidence: string[] }
type Page = 'Overview' | 'Eligibility analyzer' | 'Evidence explorer' | 'Policy intelligence' | 'Testing lab'

const apiBase = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
const demoDocuments: Document[] = [
  { id: 'D1', type: 'final_policy', content: 'Final official Nexa placement policy: minimum CGPA 7.0 and zero active backlogs.' },
  { id: 'D2', type: 'draft_policy', content: 'Draft policy: minimum CGPA 7.5.' },
  { id: 'D3', type: 'student_record', content: 'Asha has a CGPA of 7.2.' },
  { id: 'D5', type: 'student_record', content: 'Asha has no active backlogs.' },
]
const nav: { label: Page; icon: typeof LayoutDashboard }[] = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Eligibility analyzer', icon: BrainCircuit },
  { label: 'Evidence explorer', icon: FileSearch },
  { label: 'Policy intelligence', icon: ShieldCheck },
  { label: 'Testing lab', icon: FlaskConical },
]

function App() {
  const [page, setPage] = useState<Page>('Overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [connected, setConnected] = useState<boolean | null>(null)
  const [caseId, setCaseId] = useState('NEXA-001')
  const [question, setQuestion] = useState('Is Asha eligible for the Nexa placement drive?')
  const [docsText, setDocsText] = useState(JSON.stringify(demoDocuments, null, 2))
  const [showEditor, setShowEditor] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [testResults, setTestResults] = useState<{ name: string; expected: string; actual: string; passed: boolean }[]>([])
  const [testLoading, setTestLoading] = useState(false)
  const [history, setHistory] = useState<Result[]>([])

  const documents = useMemo(() => {
    try { const parsed = JSON.parse(docsText); return Array.isArray(parsed) ? parsed as Document[] : [] } catch { return [] }
  }, [docsText])

  useEffect(() => {
    let alive = true
    const check = async () => {
      try { const response = await fetch(`${apiBase}/api/health`); if (alive) setConnected(response.ok) }
      catch { if (alive) setConnected(false) }
    }
    check()
    const timer = window.setInterval(check, 10000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [])

  async function analyzeCase() {
    setLoading(true); setError(''); setResult(null)
    try {
      const parsed = JSON.parse(docsText)
      if (!Array.isArray(parsed)) throw new Error('Source documents must be a JSON array.')
      const response = await fetch(`${apiBase}/api/context-war`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ case_id: caseId, question, documents: parsed }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'The case could not be analyzed.')
      setResult(data); setHistory(old => [data, ...old].slice(0, 20))
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to connect to EVIDEX.') }
    finally { setLoading(false) }
  }

  async function runTests() {
    setTestLoading(true); setTestResults([])
    const cases = [
      { name: 'Final policy overrides draft', expected: 'eligible', docs: demoDocuments },
      { name: 'Missing backlog record', expected: 'insufficient_info', docs: [demoDocuments[0], demoDocuments[2]] },
      { name: 'Active backlog blocks eligibility', expected: 'ineligible', docs: [demoDocuments[0], demoDocuments[2], { id: 'D6', type: 'student_record', content: 'Asha has 1 active backlog.' }] },
      { name: 'Below CGPA threshold', expected: 'ineligible', docs: [demoDocuments[0], { id: 'D3', type: 'student_record', content: 'Asha has a CGPA of 6.8.' }, demoDocuments[3]] },
      { name: 'Conflicting same-authority CGPA records', expected: 'insufficient_info', docs: [demoDocuments[0], demoDocuments[3], { id: 'D4', type: 'official_student_record', content: 'Asha CGPA is 7.4.' }, { id: 'D6', type: 'official_student_record', content: 'Asha CGPA is 6.9.' }] },
    ]
    const outcomes = []
    for (const item of cases) {
      try {
        const response = await fetch(`${apiBase}/api/context-war`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ case_id: `TEST-${outcomes.length + 1}`, question: 'Evaluate placement eligibility', documents: item.docs }) })
        const data = await response.json()
        const actual = response.ok ? data.decision : `error: ${data.detail || response.status}`
        outcomes.push({ name: item.name, expected: item.expected, actual, passed: actual === item.expected })
      } catch { outcomes.push({ name: item.name, expected: item.expected, actual: 'connection error', passed: false }) }
    }
    setTestResults(outcomes); setTestLoading(false)
  }

  const filteredDocs = documents.filter(doc => `${doc.id} ${doc.type} ${doc.content}`.toLowerCase().includes(query.toLowerCase()))
  const policies = documents.filter(doc => /policy|eligibility/i.test(`${doc.type} ${doc.content}`))
  const stats = [
    { label: 'Cases analyzed this session', value: String(history.length), note: 'Live session count', icon: Activity, tone: 'cyan' },
    { label: 'Eligible decisions', value: String(history.filter(item => item.decision === 'eligible').length), note: 'From completed analyses', icon: CheckCircle2, tone: 'green' },
    { label: 'Documents loaded', value: String(documents.length), note: 'Current case workspace', icon: FileCheck2, tone: 'violet' },
    { label: 'API status', value: connected === null ? 'Checking' : connected ? 'Online' : 'Offline', note: 'Live backend health check', icon: Zap, tone: 'amber' },
  ]

  function changePage(next: Page) { setPage(next); setMobileOpen(false); setError('') }
  function loadDemo() { setCaseId('NEXA-001'); setQuestion('Is Asha eligible for the Nexa placement drive?'); setDocsText(JSON.stringify(demoDocuments, null, 2)); setResult(null); setPage('Eligibility analyzer') }

  return <div className="app-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand-lockup"><div className="brand-mark"><Network size={21}/></div><div><div className="brand-name">evidex<span>.</span></div><div className="brand-sub">DECISION INTELLIGENCE</div></div><button className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
      <div className="workspace-switcher"><div className="workspace-avatar">CV</div><div className="workspace-copy"><strong>CodeVelocity</strong><span>Hackathon workspace</span></div><span className="muted-icon">⌄</span></div>
      <div className="nav-label">WORKSPACE</div><nav className="nav-list">{nav.map(item => { const Icon = item.icon; return <button key={item.label} className={`nav-item ${page === item.label ? 'nav-active' : ''}`} onClick={() => changePage(item.label)}><Icon size={17}/><span>{item.label}</span>{item.label === 'Testing lab' && <span className="nav-count">05</span>}</button> })}</nav>
      <div className="sidebar-bottom"><div className="sidebar-status"><span className={`status-dot ${connected === false ? 'status-offline' : ''}`}/><span>{connected === null ? 'Checking API connection' : connected ? 'Decision engine connected' : 'Decision engine offline'}</span></div><div className="user-card"><div className="user-avatar">SP</div><div className="user-copy"><strong>Shreyam Kumar Poddar</strong><span>Workspace owner</span></div><Fingerprint size={16} className="muted-icon"/></div></div>
    </aside>
    {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={19}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{page}</strong></div></div><div className="topbar-right"><div className="live-indicator"><span className={`status-dot ${connected === false ? 'status-offline' : ''}`}/>{connected === null ? 'CHECKING CONNECTION' : connected ? 'API CONNECTED' : 'API DISCONNECTED'}</div><div className="top-avatar">SP</div></div></header>
      <div className="content-wrap">
        <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> CAMPUS PLACEMENT INTELLIGENCE <span className="sample-tag">LIVE WORKSPACE</span></div><h1>{page === 'Overview' ? <>Make decisions<br/><span>with evidence.</span></> : page}</h1><p className="welcome-description">{page === 'Overview' ? 'An evidence-driven workspace for campus placement eligibility, policy interpretation and verification.' : page === 'Eligibility analyzer' ? 'Evaluate a placement case against authoritative policies and student records.' : page === 'Evidence explorer' ? 'Search and inspect the source records available in the current case workspace.' : page === 'Policy intelligence' ? 'Review policy records, authority levels and potential conflicts before making decisions.' : 'Run repeatable decision checks against the live EVIDEX API.'}</p></div><div className="welcome-actions"><span className="secure-chip"><Fingerprint size={14}/> Evidence-first verification</span><button className="secondary-button" onClick={loadDemo}><Zap size={14}/> New analysis</button></div></div>

        {page === 'Overview' && <>
          <section className="metric-grid">{stats.map(item => { const Icon = item.icon; return <motion.div className="panel metric-card" key={item.label} whileHover={{ y: -3 }}><div className="metric-top"><div className={`metric-icon ${item.tone}`}><Icon size={17}/></div><span className="metric-delta neutral-delta">LIVE</span></div><div className="metric-label">{item.label}</div><div className="metric-value">{item.value}</div><div className="metric-foot">{item.note}</div></motion.div> })}</section>
          <section className="overview-grid"><div className="panel activity-panel"><div className="panel-heading"><div><div className="section-kicker">WORKSPACE ACTIVITY</div><h2>Recent decisions</h2></div><span className="subtle-label">CURRENT SESSION</span></div>{history.length ? <div className="history-list">{history.map((item, index) => <div className="evidence-row" key={`${item.case_id}-${index}`}><div className="doc-icon"><FileCheck2 size={14}/></div><div><strong>{item.case_id}</strong><span>{item.evidence.length} evidence records</span></div><span className={`decision-chip ${item.decision}`}>{item.decision.replace('_', ' ')}</span></div>)}</div> : <div className="empty-state compact"><div className="empty-icon"><Activity size={24}/></div><h3>No decisions yet</h3><p>Run an eligibility analysis to populate this activity panel.</p><button className="text-action" onClick={loadDemo}>Open sample analysis <ArrowRight size={13}/></button></div>}</div>
          <div className="panel system-panel"><div className="panel-heading"><div><div className="section-kicker">SYSTEM HEALTH</div><h2>Engine status</h2></div><span className={`healthy-pill ${connected === false ? 'pill-offline' : ''}`}><i className="status-dot"/>{connected === null ? 'Checking' : connected ? 'Connected' : 'Offline'}</span></div><div className="health-orbit"><div className="orbit orbit-outer"/><div className="orbit orbit-inner"/><div className="health-core"><Activity size={22}/><strong>{connected === null ? '...' : connected ? 'Ready' : 'Offline'}</strong><small>API HEALTH</small></div></div><div className="health-list"><HealthLine label="API gateway" value={connected ? 'Operational' : connected === false ? 'Unavailable' : 'Checking'}/><HealthLine label="Decision engine" value={connected ? 'Available' : connected === false ? 'Unavailable' : 'Checking'}/></div><a className="text-action" href={`${apiBase}/docs`} target="_blank" rel="noreferrer">Open API documentation <ArrowRight size={13}/></a></div></section>
          <section className="bottom-grid"><div className="panel workflow-panel"><div className="panel-heading"><div><div className="section-kicker">HOW IT WORKS</div><h2>Decision workflow</h2></div><span className="subtle-label">4 STAGES</span></div><div className="workflow-steps"><WorkflowStep number="01" title="Ingest records" detail="Read policies, student records and corrections."/><WorkflowStep number="02" title="Resolve authority" detail="Prefer authoritative, applicable records."/><WorkflowStep number="03" title="Evaluate criteria" detail="Check every required eligibility fact."/><WorkflowStep number="04" title="Return evidence" detail="Return the decision with supporting IDs." last/></div></div><div className="panel principles-panel"><div className="panel-heading"><div><div className="section-kicker">DECISION PRINCIPLES</div><h2>Built for trust</h2></div><ShieldCheck className="principle-icon"/></div><Principle icon={<Fingerprint size={17}/>} title="Evidence over assumptions" detail="Every outcome must be supported by supplied records."/><Principle icon={<FileCheck2 size={17}/>} title="Authority-aware decisions" detail="Draft policies do not override final policies."/><Principle icon={<ShieldCheck size={17}/>} title="Honest uncertainty" detail="Missing or conflicting facts produce insufficient information."/></div></section>
        </>}

        {page === 'Eligibility analyzer' && <section className="analyzer-section"><div className="section-title-row"><div><h2>New case analysis</h2><p>Submit a case and let the engine evaluate its source records.</p></div><span className="engine-badge"><span className="pulse-dot"/> ENGINE V1.1</span></div><div className="analyzer-grid"><div className="panel input-panel"><div className="input-title"><div className="input-icon"><BrainCircuit size={18}/></div><div><h3>Case input</h3><span>Provide the case context below</span></div></div><label className="field-label">CASE IDENTIFIER</label><input className="text-input" value={caseId} onChange={e => setCaseId(e.target.value)} placeholder="e.g. NEXA-001"/><label className="field-label">DECISION QUESTION</label><textarea className="text-input question-input" value={question} onChange={e => setQuestion(e.target.value)}/><div className="documents-heading"><div><label className="field-label">SOURCE DOCUMENTS</label><span>{documents.length} records loaded</span></div><button className="subtle-button" onClick={() => setShowEditor(v => !v)}>{showEditor ? 'Hide editor' : 'Edit records'} <span>⌄</span></button></div>{showEditor ? <textarea className="text-input json-input" value={docsText} onChange={e => setDocsText(e.target.value)} spellCheck={false}/> : <div className="attached-docs">{documents.map(doc => <div className="attached-doc" key={doc.id}><div className="doc-icon"><FileCheck2 size={14}/></div><div className="doc-info"><strong>{doc.id}</strong><span>{doc.type.replace(/_/g, ' ')}</span></div><CheckCircle2 size={14} className="doc-check"/></div>)}</div>}<button className="analyze-button" disabled={loading || !connected} onClick={analyzeCase}>{loading ? <span className="button-spinner"/> : <Sparkles size={16}/>} {loading ? 'Analyzing records...' : 'Analyze eligibility'} <ArrowRight size={15}/></button>{!connected && <p className="connection-note connection-error">Backend connection is unavailable. Start the API server to analyze cases.</p>}{error && <div className="error-box"><CircleAlert size={15}/>{error}</div>}<div className="privacy-note"><ShieldCheck size={12}/> Decisions are generated from the supplied source records.</div></div>
          <div className="panel result-panel"><div className="section-kicker">DECISION OUTPUT</div><h3>Verification report</h3>{result ? <div className="result-content"><div className={`decision-banner ${result.decision}`}><div className="decision-icon">{result.decision === 'eligible' ? <CheckCircle2 size={19}/> : result.decision === 'ineligible' ? <CircleAlert size={19}/> : <Clock3 size={19}/>}</div><div><span>FINAL DECISION</span><strong>{result.decision.replace('_', ' ')}</strong></div><span className="decision-verified">API result</span></div><div className="result-meta"><div><span>CASE ID</span><strong>{result.case_id}</strong></div><div><span>EVIDENCE RECORDS</span><strong>{result.evidence.length}</strong></div></div><div className="result-block"><div className="result-block-heading"><strong>Supporting evidence</strong><span>{result.evidence.length} selected</span></div>{result.evidence.length ? result.evidence.map(id => <div className="evidence-row" key={id}><div className="evidence-check"><CheckCircle2 size={13}/></div><div><strong>{id}</strong><span>{documents.find(doc => doc.id === id)?.content || 'Selected source record'}</span></div></div>) : <p className="muted-copy">No relevant evidence records could be established from the supplied documents.</p>}</div><button className="secondary-button report-button" onClick={() => navigator.clipboard?.writeText(JSON.stringify(result, null, 2))}>Copy decision JSON</button></div> : <div className="empty-result"><div className="empty-visual"><div className="empty-ring ring-a"/><div className="empty-ring ring-b"/><div className="empty-icon"><BrainCircuit size={27}/></div></div><h3>Awaiting case analysis</h3><p>Submit a case to generate a decision backed by supplied evidence and policy records.</p><div className="empty-tags"><span>Policy checks</span><span>Evidence matching</span><span>Decision validation</span></div></div>}</div></div></section>}

        {page === 'Evidence explorer' && <section className="panel data-panel"><div className="panel-heading"><div><div className="section-kicker">SOURCE LIBRARY</div><h2>Evidence records</h2><p className="panel-subtitle">Inspect the documents loaded into the current case.</p></div><span className="subtle-label">{documents.length} RECORDS</span></div><div className="search-field"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by document ID, type or content..."/></div><div className="record-list">{filteredDocs.map(doc => <article className="record-card" key={doc.id}><div className="record-head"><div className="doc-icon"><FileSearch size={16}/></div><div><strong>{doc.id}</strong><span>{doc.type.replace(/_/g, ' ')}</span></div><span className="subtle-label">SOURCE</span></div><p>{doc.content}</p></article>)}{!filteredDocs.length && <div className="empty-state"><h3>No matching records</h3><p>Try another document ID or search term.</p></div>}</div></section>}

        {page === 'Policy intelligence' && <section className="panel data-panel"><div className="panel-heading"><div><div className="section-kicker">POLICY REGISTER</div><h2>Policy intelligence</h2><p className="panel-subtitle">Policy records currently supplied to the decision engine.</p></div><span className="subtle-label">{policies.length} POLICIES</span></div>{policies.length ? <div className="record-list">{policies.map(doc => { const draft = /draft|proposed|superseded|outdated/i.test(`${doc.type} ${doc.content}`); const final = /final|approved|effective/i.test(`${doc.type} ${doc.content}`); return <article className="record-card" key={doc.id}><div className="record-head"><div className="doc-icon"><ShieldCheck size={16}/></div><div><strong>{doc.id}</strong><span>{doc.type.replace(/_/g, ' ')}</span></div><span className={`decision-chip ${draft ? 'ineligible' : final ? 'eligible' : 'insufficient_info'}`}>{draft ? 'Draft / lower authority' : final ? 'Final / higher authority' : 'Authority needs review'}</span></div><p>{doc.content}</p></article> })}</div> : <div className="empty-state"><div className="empty-icon"><ShieldCheck size={25}/></div><h3>No policy records loaded</h3><p>Load a case with policy documents to inspect them here.</p><button className="text-action" onClick={loadDemo}>Load sample case <ArrowRight size={13}/></button></div>}<div className="policy-note"><ShieldCheck size={15}/> Authority labels are heuristic indicators based on supplied document metadata and text. The decision engine's extracted facts determine the result.</div></section>}

        {page === 'Testing lab' && <section className="panel data-panel"><div className="panel-heading"><div><div className="section-kicker">VALIDATION SUITE</div><h2>Decision testing lab</h2><p className="panel-subtitle">Run five repeatable cases against the live backend.</p></div><button className="analyze-button compact-button" onClick={runTests} disabled={testLoading || !connected}>{testLoading ? <span className="button-spinner"/> : <FlaskConical size={15}/>} {testLoading ? 'Running tests...' : 'Run test suite'}</button></div>{testResults.length ? <><div className="test-summary"><strong>{testResults.filter(item => item.passed).length}/{testResults.length}</strong><span>tests passed</span></div><div className="record-list">{testResults.map(item => <article className="test-row" key={item.name}><div><strong>{item.name}</strong><span>Expected: {item.expected} · Actual: {item.actual}</span></div><span className={`decision-chip ${item.passed ? 'eligible' : 'ineligible'}`}>{item.passed ? 'PASS' : 'FAIL'}</span></article>)}</div></> : <div className="empty-state"><div className="empty-icon"><FlaskConical size={25}/></div><h3>Ready to validate</h3><p>The test suite checks draft precedence, missing facts, active backlogs, threshold failures and conflicting records.</p></div>}</section>}
        <footer className="footer"><div className="footer-brand"><div className="footer-mark"><Network size={14}/></div><strong>evidex<span>.</span></strong></div><span>Evidence-driven placement decisions</span><span className="footer-version"><Activity size={12}/> BUILD 1.1.0</span></footer>
      </div>
    </main>
  </div>
}

function HealthLine({ label, value }: { label: string; value: string }) { return <div className="health-line"><span>{label}</span><span><i className="status-dot"/>{value}</span></div> }
function WorkflowStep({ number, title, detail, last = false }: { number: string; title: string; detail: string; last?: boolean }) { return <div className={`workflow-step ${last ? 'workflow-last' : ''}`}><div className="workflow-number">{number}</div><div className="workflow-icon"><CheckCircle2 size={16}/></div><div className="workflow-copy"><strong>{title}</strong><span>{detail}</span></div></div> }
function Principle({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) { return <div className="principle-item"><div className="principle-icon-wrap">{icon}</div><div><strong>{title}</strong><p>{detail}</p></div></div> }

export default App
