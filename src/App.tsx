/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useMemo } from 'react';
import { 
  Search, 
  Loader2, 
  Copy, 
  Check, 
  Download, 
  Trash2, 
  Sparkles, 
  FileText, 
  CheckCircle2, 
  Filter, 
  Upload, 
  RefreshCw,
  SlidersHorizontal,
  ChevronRight,
  ListChecks,
  AlertCircle,
  BarChart3,
  PieChart as PieIcon,
  ShieldAlert,
  Activity,
  Layers,
  CheckCircle,
  Briefcase,
  Scale,
  ShieldCheck,
  DollarSign,
  AlertTriangle,
  Code,
  Binary,
  Wifi,
  Radio,
  Sliders,
  Plus,
  FolderPlus,
  FileDown,
  FolderSync,
  Layers2
} from 'lucide-react';
import Markdown from 'react-markdown';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Legend
} from 'recharts';

interface ScenarioItem {
  id: string;
  rawText: string;
  title?: string;
  description: string;
  category: string;
  categoryLabel: string;
  completed: boolean;
}

interface RecommendationItem {
  category?: string;
  categoryLabel?: string;
  title: string;
  advice: string;
}

interface SubsystemItem {
  name: string;
  status: 'covered' | 'partial' | 'uncovered';
  totalDimensions: number;
  coveredDimensions: number;
  uncoveredSummary?: string;
}

const PRESETS = [
  {
    name: 'Invoice Billing Engine',
    feature: `Invoicing & Payment Processing Engine: Supports draft & posted invoices, line item edits, tax auto-calculation (Avalara), partial/full payments, credit & debit memos, PDF rendering, multi-currency conversion, and ERP sync (NetSuite, QBO).`,
    testCases: `API - Create Draft Invoice and verify line items
API - Edit Draft Invoice taxable field
API - Post Invoice and verify tax calculation
API - Apply full payment to Posted Invoice
API - Reverse payment added to Posted Invoice
API - Apply credit memo to Invoice
API - Export Invoice PDF and verify headers
API - Delete Draft Invoice`
  },
  {
    name: 'User Authentication & Session',
    feature: `User Authentication & Authorization System: Supports email/password login, OAuth 2.0 (Google, GitHub), Multi-Factor Authentication (TOTP/SMS), password resets, session token rotation, rate-limiting, and account locking after failed attempts.`,
    testCases: `TC_001: User login with valid email and password
TC_002: System shows error on invalid password
TC_003: User triggers password reset email flow
TC_004: Logout invalidates session token and clears cookies
TC_005: OAuth login with Google creates user record`
  },
  {
    name: 'E-commerce Shopping Cart',
    feature: `E-commerce Checkout & Inventory Engine: Manages cart line items, promotional coupon codes, real-time inventory reservation, shipping address validation, tiered volume discounts, tax estimation, and Stripe payment gateway integration.`,
    testCases: `TC_CART_01: Add item to cart and verify subtotal
TC_CART_02: Remove item from cart updates subtotal
TC_CART_03: Apply valid 10% discount promo code
TC_CART_04: Proceed to checkout with valid shipping address
TC_CART_05: Process successful payment via Stripe API`
  }
];

export default function App() {
  const [existingTestCases, setExistingTestCases] = useState('');
  const [stagedGeneratedTests, setStagedGeneratedTests] = useState('');
  const [activeTestTab, setActiveTestTab] = useState<'existing' | 'staged' | 'combined'>('existing');

  // Export / Download Modal State
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'uncovered' | 'staged' | 'combined' | 'existing' | 'report'>('uncovered');
  const [exportFormat, setExportFormat] = useState<'txt' | 'csv' | 'md' | 'json'>('md');

  const [targetFeature, setTargetFeature] = useState('');
  const [uncoveredTestCases, setUncoveredTestCases] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [includeBusinessScenarios, setIncludeBusinessScenarios] = useState(true);
  const [includeTechnicalScenarios, setIncludeTechnicalScenarios] = useState(true);
  const [viewMode, setViewMode] = useState<'cards' | 'markdown'>('cards');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'workbench' | 'dashboard'>('workbench');
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  
  // Coverage Delta & Saturation tracking states
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [isFullyCovered, setIsFullyCovered] = useState(false);
  const [coveragePercentage, setCoveragePercentage] = useState<number | null>(null);
  const [coveredAreas, setCoveredAreas] = useState<string[]>([]);
  const [uncoveredAreas, setUncoveredAreas] = useState<string[]>([]);
  const [subsystems, setSubsystems] = useState<SubsystemItem[]>([]);
  const [showCoveredDetails, setShowCoveredDetails] = useState(false);
  const [showSubsystemsView, setShowSubsystemsView] = useState(true);

  // States for Gherkin & Test Code generation
  const [generatingGherkin, setGeneratingGherkin] = useState(false);
  const [gherkinModalOpen, setGherkinModalOpen] = useState(false);
  const [gherkinContent, setGherkinContent] = useState('');

  const [generatingCodeForId, setGeneratingCodeForId] = useState<string | null>(null);
  const [testCodeModalOpen, setTestCodeModalOpen] = useState(false);
  const [testCodeContent, setTestCodeContent] = useState('');
  const [testCodeTitle, setTestCodeTitle] = useState('');

  const [generatingDataForId, setGeneratingDataForId] = useState<string | null>(null);
  const [testDataModalOpen, setTestDataModalOpen] = useState(false);
  const [testDataContent, setTestDataContent] = useState('');
  const [testDataTitle, setTestDataTitle] = useState('');

  const featureFileInputRef = useRef<HTMLInputElement>(null);
  const testCasesFileInputRef = useRef<HTMLInputElement>(null);

  const handleAnalyze = async () => {
    if (!existingTestCases.trim() || !targetFeature.trim()) return;
    setLoading(true);
    setErrorMessage(null);
    setUncoveredTestCases('');
    setCheckedItems({});
    setRecommendations([]);
    setIsFullyCovered(false);
    setCoveragePercentage(null);
    setCoveredAreas([]);
    setUncoveredAreas([]);
    setSubsystems([]);

    try {
      const effectiveTestCases = stagedGeneratedTests.trim()
        ? `${existingTestCases.trim()}\n\n# Previously Generated Tests:\n${stagedGeneratedTests.trim()}`
        : existingTestCases;

      const response = await fetch('/api/analyze-test-coverage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          existingTestCases: effectiveTestCases, 
          targetFeature, 
          includeBusinessScenarios,
          includeTechnicalScenarios
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Server error (${response.status})`);
      }
      const resultText = data.uncoveredTestCases?.trim() || '';
      setUncoveredTestCases(resultText);
      setHasAnalyzed(true);

      // Automatically accumulate newly generated tests into the separate Newly Generated window
      if (resultText) {
        setStagedGeneratedTests(prev => {
          if (!prev.trim()) return resultText;
          if (prev.includes(resultText)) return prev;
          return prev.trim() + '\n\n' + resultText;
        });
      }
      
      const fullyCovered = Boolean(data.isFullyCovered || (!resultText && data.isFullyCovered !== false));
      setIsFullyCovered(fullyCovered);

      if (typeof data.coveragePercentage === 'number') {
        setCoveragePercentage(data.coveragePercentage);
      } else if (fullyCovered) {
        setCoveragePercentage(100);
      } else {
        setCoveragePercentage(null);
      }

      if (Array.isArray(data.coveredAreas)) {
        setCoveredAreas(data.coveredAreas);
      }
      if (Array.isArray(data.uncoveredAreas)) {
        setUncoveredAreas(data.uncoveredAreas);
      }
      if (Array.isArray(data.subsystems)) {
        setSubsystems(data.subsystems);
      }

      if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
        setRecommendations(data.recommendations);
      }
    } catch (error: any) {
      console.error('Error:', error);
      setErrorMessage(error?.message || 'Failed to analyze test coverage. Please retry in a moment.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyPreset = (preset: typeof PRESETS[0]) => {
    setErrorMessage(null);
    setTargetFeature(preset.feature);
    setExistingTestCases(preset.testCases);
    setHasAnalyzed(false);
    setIsFullyCovered(false);
    setCoveragePercentage(null);
    setCoveredAreas([]);
    setUncoveredAreas([]);
    setSubsystems([]);
  };

  const handleClearAll = () => {
    setErrorMessage(null);
    setTargetFeature('');
    setExistingTestCases('');
    setStagedGeneratedTests('');
    setActiveTestTab('existing');
    setUncoveredTestCases('');
    setRecommendations([]);
    setCheckedItems({});
    setHasAnalyzed(false);
    setIsFullyCovered(false);
    setCoveragePercentage(null);
    setCoveredAreas([]);
    setUncoveredAreas([]);
    setSubsystems([]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'feature' | 'testCases' | 'staged') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (target === 'feature') {
        setTargetFeature(content);
      } else if (target === 'staged') {
        setStagedGeneratedTests(content);
        setActiveTestTab('staged');
      } else {
        setExistingTestCases(content);
        setActiveTestTab('existing');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearStaged = () => {
    setStagedGeneratedTests('');
  };

  const handleGenerateGherkin = async () => {
    if (!uncoveredTestCases || !targetFeature) return;
    setGeneratingGherkin(true);
    try {
      const res = await fetch('/api/generate-gherkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetFeature, uncoveredTestCases })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate Gherkin');
      setGherkinContent(data.gherkin || '');
      setGherkinModalOpen(true);
    } catch (err: any) {
      alert(err?.message || 'Error generating Gherkin feature file.');
    } finally {
      setGeneratingGherkin(false);
    }
  };

  const handleGenerateTestCode = async (scenario: ScenarioItem) => {
    setGeneratingCodeForId(scenario.id);
    try {
      const res = await fetch('/api/generate-test-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          scenarioTitle: scenario.title || 'Test Scenario', 
          scenarioDescription: scenario.description || scenario.rawText 
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate test code');
      setTestCodeTitle(scenario.title || 'Automated Test Script');
      setTestCodeContent(data.testCode || '');
      setTestCodeModalOpen(true);
    } catch (err: any) {
      alert(err?.message || 'Error generating test code.');
    } finally {
      setGeneratingCodeForId(null);
    }
  };

  const handleGenerateTestData = async (scenario: ScenarioItem) => {
    setGeneratingDataForId(scenario.id);
    try {
      const res = await fetch('/api/generate-test-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          scenarioTitle: scenario.title || 'Test Scenario', 
          scenarioDescription: scenario.description || scenario.rawText 
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate test data');
      setTestDataTitle(scenario.title || 'AI Test Data & Mock Payloads');
      setTestDataContent(data.testData || '');
      setTestDataModalOpen(true);
    } catch (err: any) {
      alert(err?.message || 'Error generating test data.');
    } finally {
      setGeneratingDataForId(null);
    }
  };

  const parsedScenarios = useMemo(() => {
    if (!uncoveredTestCases) return [];
    const lines = uncoveredTestCases.split('\n').filter(line => {
      const t = line.trim();
      return t.length > 0 && 
        !t.toLowerCase().includes('no missing test cases') && 
        !t.toLowerCase().includes('no uncovered test cases');
    });
    return lines.map((line, idx) => {
      const id = `scenario-${idx}`;
      let clean = line.replace(/^[-*•]\s+/, '').replace(/^\d+\.\s+/, '').trim();
      
      // Extract title and description if available
      let title = '';
      let description = clean;
      const match = clean.match(/^\*\*(.*?)\*\*:\s*(.*)/);
      if (match) {
        title = match[1];
        description = match[2];
      } else {
        const colonIdx = clean.indexOf(':');
        if (colonIdx > 0 && colonIdx < 80) {
          title = clean.substring(0, colonIdx).replace(/\*\*/g, '').trim();
          description = clean.substring(colonIdx + 1).trim();
        }
      }

      // Check for explicit bracket tag first (e.g. [Functional & Happy Path], [Negative & Alternate Flows], [Core Domain Logic], [Real-World & Operations], etc.)
      const tagMatch = clean.match(/\[(.*?)\]/);
      const tagText = tagMatch ? tagMatch[1].toLowerCase().trim() : '';

      let category = 'edge';
      let categoryLabel = 'Edge Cases & Stress';

      // Full Spectrum Testing Pillars
      if (tagText.includes('functional') || tagText.includes('happy path') || tagText.includes('primary flow') || tagText.includes('baseline') || tagText.includes('journey')) {
        category = 'functional';
        categoryLabel = 'Functional & Happy Path';
      } else if (tagText.includes('negative') || tagText.includes('alternate') || tagText.includes('fallback') || tagText.includes('cancellation') || tagText.includes('rollback')) {
        category = 'negative';
        categoryLabel = 'Negative & Alternate Flows';
      } else if (tagText.includes('core') || tagText.includes('domain') || tagText.includes('business') || tagText.includes('finance') || tagText.includes('pricing') || tagText.includes('billing')) {
        category = 'core';
        categoryLabel = 'Core Domain Logic';
      } else if (tagText.includes('real-world') || tagText.includes('operation') || tagText.includes('environment')) {
        category = 'operations';
        categoryLabel = 'Real-World & Operations';
      } else if (tagText.includes('security') || tagText.includes('integrity') || tagText.includes('fraud') || tagText.includes('exploit') || tagText.includes('compliance') || tagText.includes('audit')) {
        category = 'security';
        categoryLabel = 'Security & Integrity';
      } else if (tagText.includes('stress') || tagText.includes('edge')) {
        category = 'stress';
        categoryLabel = 'Edge Cases & Stress';
      }
      // Technical QA tags
      else if (tagText.includes('input') || tagText.includes('validation')) {
        category = 'input';
        categoryLabel = 'Input Validation';
      } else if (tagText.includes('boundary') || tagText.includes('limit') || tagText.includes('range')) {
        category = 'boundary';
        categoryLabel = 'Boundary Conditions';
      } else if (tagText.includes('error') || tagText.includes('exception') || tagText.includes('status code')) {
        category = 'error';
        categoryLabel = 'Error & Exceptions';
      } else if (tagText.includes('api') || tagText.includes('network') || tagText.includes('state') || tagText.includes('integration')) {
        category = 'network';
        categoryLabel = 'API & State Integration';
      } else {
        // Fallback: heuristic classification on combined text
        const combinedText = (title + ' ' + description).toLowerCase();

        if (
          combinedText.includes('happy path') || 
          combinedText.includes('primary flow') || 
          combinedText.includes('core flow') || 
          combinedText.includes('standard workflow') ||
          combinedText.includes('successful completion') ||
          combinedText.includes('end-to-end journey')
        ) {
          category = 'functional';
          categoryLabel = 'Functional & Happy Path';
        } else if (
          combinedText.includes('cancellation') || 
          combinedText.includes('alternate flow') || 
          combinedText.includes('fallback path') || 
          combinedText.includes('rollback') || 
          combinedText.includes('negative flow') ||
          combinedText.includes('rejected flow')
        ) {
          category = 'negative';
          categoryLabel = 'Negative & Alternate Flows';
        } else if (
          combinedText.includes('null') || 
          combinedText.includes('empty string') || 
          combinedText.includes('whitespace') || 
          combinedText.includes('regex') || 
          combinedText.includes('special character') || 
          combinedText.includes('payload format') ||
          combinedText.includes('validation')
        ) {
          category = 'input';
          categoryLabel = 'Input Validation';
        } else if (
          combinedText.includes('boundary') || 
          combinedText.includes('off-by-one') || 
          combinedText.includes('pagination limit') || 
          combinedText.includes('max length') ||
          combinedText.includes('min length')
        ) {
          category = 'boundary';
          categoryLabel = 'Boundary Conditions';
        } else if (
          combinedText.includes('500') || 
          combinedText.includes('400') || 
          combinedText.includes('404') || 
          combinedText.includes('422') || 
          combinedText.includes('exception') || 
          combinedText.includes('unhandled promise')
        ) {
          category = 'error';
          categoryLabel = 'Error & Exceptions';
        } else if (
          combinedText.includes('timeout') || 
          combinedText.includes('retry') || 
          combinedText.includes('latency') || 
          combinedText.includes('network drop') || 
          combinedText.includes('api failure')
        ) {
          category = 'network';
          categoryLabel = 'API & State Integration';
        } else if (
          combinedText.includes('tamper') || 
          combinedText.includes('exploit') || 
          combinedText.includes('security') || 
          combinedText.includes('fraud') || 
          combinedText.includes('anti-cheat') || 
          combinedText.includes('integrity') || 
          combinedText.includes('unauthorized')
        ) {
          category = 'security';
          categoryLabel = 'Security & Integrity';
        } else if (
          combinedText.includes('environment') || 
          combinedText.includes('sensor') || 
          combinedText.includes('hardware') || 
          combinedText.includes('telemetry') || 
          combinedText.includes('real-world') || 
          combinedText.includes('operation')
        ) {
          category = 'operations';
          categoryLabel = 'Real-World & Operations';
        } else if (
          combinedText.includes('formula') || 
          combinedText.includes('physics') || 
          combinedText.includes('algorithm') || 
          combinedText.includes('workflow') || 
          combinedText.includes('calculation') || 
          combinedText.includes('mechanics') || 
          combinedText.includes('rule')
        ) {
          category = 'core';
          categoryLabel = 'Core Domain Logic';
        } else {
          category = 'stress';
          categoryLabel = 'Edge Cases & Stress';
        }
      }

      // Clean title from any leading [Tag]
      const cleanTitle = title.replace(/^\[.*?\]\s*/, '').trim();

      return {
        id,
        rawText: line,
        title: cleanTitle || `Scenario ${idx + 1}`,
        description,
        category,
        categoryLabel,
        completed: !!checkedItems[id]
      } as ScenarioItem;
    });
  }, [uncoveredTestCases, checkedItems]);

  const getCategoryMeta = (cat: string) => {
    switch (cat) {
      case 'functional':
      case 'happy':
        return {
          icon: CheckCircle2,
          badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
          activeChipClass: 'bg-teal-600/30 text-teal-200 font-medium border border-teal-500/50',
          color: '#14b8a6',
          label: 'Functional & Happy Path'
        };
      case 'negative':
      case 'alternate':
        return {
          icon: Layers,
          badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
          activeChipClass: 'bg-violet-600/30 text-violet-200 font-medium border border-violet-500/50',
          color: '#8b5cf6',
          label: 'Negative & Alternate Flows'
        };
      case 'core':
      case 'business':
        return {
          icon: Briefcase,
          badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
          activeChipClass: 'bg-indigo-600/30 text-indigo-200 font-medium border border-indigo-500/50',
          color: '#6366f1',
          label: 'Core Domain Logic'
        };
      case 'operations':
      case 'real-world':
        return {
          icon: Radio,
          badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
          activeChipClass: 'bg-amber-600/30 text-amber-200 font-medium border border-amber-500/50',
          color: '#f59e0b',
          label: 'Real-World & Operations'
        };
      case 'security':
      case 'fraud':
      case 'compliance':
        return {
          icon: ShieldCheck,
          badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
          activeChipClass: 'bg-rose-600/30 text-rose-200 font-medium border border-rose-500/50',
          color: '#f43f5e',
          label: 'Security & Integrity'
        };
      case 'stress':
      case 'edge':
        return {
          icon: AlertTriangle,
          badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
          activeChipClass: 'bg-cyan-600/30 text-cyan-200 font-medium border border-cyan-500/50',
          color: '#06b6d4',
          label: 'Edge Cases & Stress'
        };
      case 'input':
        return {
          icon: Code,
          badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
          activeChipClass: 'bg-emerald-600/30 text-emerald-200 font-medium border border-emerald-500/50',
          color: '#10b981',
          label: 'Input Validation'
        };
      case 'boundary':
        return {
          icon: Binary,
          badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
          activeChipClass: 'bg-cyan-600/30 text-cyan-200 font-medium border border-cyan-500/50',
          color: '#06b6d4',
          label: 'Boundary Conditions'
        };
      case 'error':
        return {
          icon: AlertTriangle,
          badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
          activeChipClass: 'bg-rose-600/30 text-rose-200 font-medium border border-rose-500/50',
          color: '#f43f5e',
          label: 'Error & Exceptions'
        };
      case 'network':
      default:
        return {
          icon: Wifi,
          badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
          activeChipClass: 'bg-blue-600/30 text-blue-200 font-medium border border-blue-500/50',
          color: '#3b82f6',
          label: 'API & State Integration'
        };
    }
  };

  const availableCategories = useMemo(() => {
    if (parsedScenarios.length > 0) {
      const map = new Map<string, { category: string; label: string; count: number }>();
      parsedScenarios.forEach(s => {
        const existing = map.get(s.category);
        if (existing) {
          existing.count++;
        } else {
          map.set(s.category, { category: s.category, label: s.categoryLabel, count: 1 });
        }
      });
      return Array.from(map.values());
    }

    if (includeBusinessScenarios && includeTechnicalScenarios) {
      return [
        { category: 'functional', label: 'Functional & Happy Path', count: 0 },
        { category: 'negative', label: 'Negative & Alternate Flows', count: 0 },
        { category: 'core', label: 'Core Domain Logic', count: 0 },
        { category: 'operations', label: 'Real-World & Operations', count: 0 },
        { category: 'security', label: 'Security & Integrity', count: 0 },
        { category: 'input', label: 'Input Validation', count: 0 },
        { category: 'boundary', label: 'Boundary Conditions', count: 0 },
        { category: 'error', label: 'Error & Exceptions', count: 0 },
        { category: 'network', label: 'API & State Integration', count: 0 },
      ];
    } else if (includeBusinessScenarios) {
      return [
        { category: 'functional', label: 'Functional & Happy Path', count: 0 },
        { category: 'negative', label: 'Negative & Alternate Flows', count: 0 },
        { category: 'core', label: 'Core Domain Logic', count: 0 },
        { category: 'operations', label: 'Real-World & Operations', count: 0 },
        { category: 'security', label: 'Security & Integrity', count: 0 },
        { category: 'stress', label: 'Edge Cases & Stress', count: 0 },
      ];
    } else {
      return [
        { category: 'functional', label: 'Functional & Happy Path', count: 0 },
        { category: 'negative', label: 'Negative & Alternate Flows', count: 0 },
        { category: 'input', label: 'Input Validation', count: 0 },
        { category: 'boundary', label: 'Boundary Conditions', count: 0 },
        { category: 'error', label: 'Error & Exceptions', count: 0 },
        { category: 'network', label: 'API & State Integration', count: 0 },
      ];
    }
  }, [parsedScenarios, includeBusinessScenarios, includeTechnicalScenarios]);

  const activeRecommendations = useMemo<RecommendationItem[]>(() => {
    if (recommendations && recommendations.length > 0) {
      return recommendations;
    }

    // If we have parsedScenarios, dynamically derive top recommendations from actual detected scenarios
    if (parsedScenarios.length > 0) {
      const categoriesPresent = Array.from(new Set(parsedScenarios.map(s => s.category)));
      return categoriesPresent.slice(0, 4).map((cat) => {
        const meta = getCategoryMeta(cat);
        const sample = parsedScenarios.find(s => s.category === cat);
        return {
          category: cat,
          categoryLabel: sample?.categoryLabel || meta.label,
          title: sample?.title || `${meta.label} Hardening`,
          advice: sample?.description 
            ? `Focus comprehensive verification on: ${sample.description}` 
            : `Ensure robust coverage for ${meta.label.toLowerCase()} mechanics and failure modes.`
        };
      });
    }

    // Default domain-adaptive guidance based on active mode
    if (includeBusinessScenarios && includeTechnicalScenarios) {
      return [
        {
          category: 'core',
          categoryLabel: 'Core Domain Logic',
          title: 'Domain State Machine & Rules',
          advice: 'Validate core domain calculations, state machines, simulation rules, and primary functional workflows for the target feature.'
        },
        {
          category: 'operations',
          categoryLabel: 'Real-World & Operations',
          title: 'Operational & Environment Resilience',
          advice: 'Simulate packet latency, hardware sensor jitter, telemetry interruptions, and peak concurrent execution.'
        },
        {
          category: 'input',
          categoryLabel: 'Input Validation & Defense',
          title: 'Schema Defense & Boundary Limits',
          advice: 'Validate null/undefined values, malformed data structures, regex boundaries, and array limits.'
        },
        {
          category: 'network',
          categoryLabel: 'API & State Integration',
          title: 'Async Synchronization & Fault Tolerance',
          advice: 'Simulate network drops, retry storms, debounced duplicate events, and optimistic state rollbacks.'
        }
      ];
    } else if (includeBusinessScenarios) {
      return [
        {
          category: 'core',
          categoryLabel: 'Core Domain Logic',
          title: 'Algorithmic Rules & Calculations',
          advice: 'Validate core domain calculations, state machines, simulation rules, and primary functional workflows for the target feature.'
        },
        {
          category: 'operations',
          categoryLabel: 'Real-World & Operations',
          title: 'Operational & Environment Stress',
          advice: 'Simulate packet latency, hardware sensor jitter, telemetry interruptions, and peak concurrent execution.'
        },
        {
          category: 'security',
          categoryLabel: 'Security & Integrity',
          title: 'Tamper Prevention & Anti-Cheat',
          advice: 'Verify parameter signing, prevent illegal state injection, throttle brute-force calls, and audit state mutation.'
        },
        {
          category: 'stress',
          categoryLabel: 'Edge Cases & Stress',
          title: 'Extreme Parameter Thresholds',
          advice: 'Test boundary limits, zero/negative inputs, concurrency race conditions, and graceful degradation during crashes.'
        }
      ];
    } else {
      return [
        {
          category: 'input',
          categoryLabel: 'Input Validation',
          title: 'Schema Defense & Sanitization',
          advice: 'Validate null, undefined, empty strings, oversized request payloads, and malformed data structures.'
        },
        {
          category: 'boundary',
          categoryLabel: 'Boundary Conditions',
          title: 'Numerical & Array Limits',
          advice: 'Test 0, 1, max-1, max thresholds, empty lists, single items, and pagination off-by-one errors.'
        },
        {
          category: 'error',
          categoryLabel: 'Error & Exceptions',
          title: 'Exception Resilience & HTTP Status',
          advice: 'Assert explicit HTTP status codes (400, 401, 404, 422, 500) and unhandled promise crash guards.'
        },
        {
          category: 'network',
          categoryLabel: 'API & State Integration',
          title: 'State Sync & Async Timeouts',
          advice: 'Simulate network drops, retry storms, debounced duplicate events, and optimistic state rollbacks.'
        }
      ];
    }
  }, [recommendations, parsedScenarios, includeBusinessScenarios, includeTechnicalScenarios]);

  const filteredScenarios = useMemo(() => {
    let list = parsedScenarios;
    if (selectedCategory !== 'all') {
      list = list.filter(item => item.category === selectedCategory);
    }
    if (!searchFilter.trim()) return list;
    const q = searchFilter.toLowerCase();
    return list.filter(item => 
      (item.title && item.title.toLowerCase().includes(q)) ||
      item.description.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q) ||
      item.rawText.toLowerCase().includes(q)
    );
  }, [parsedScenarios, searchFilter, selectedCategory]);

  const toggleCheck = (id: string) => {
    setCheckedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyToClipboard = () => {
    if (!uncoveredTestCases) return;
    navigator.clipboard.writeText(uncoveredTestCases);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const existingCount = existingTestCases.split('\n').filter(l => l.trim().length > 0).length;
  const stagedCount = stagedGeneratedTests.split('\n').filter(l => l.trim().length > 0).length;
  const uncoveredCount = parsedScenarios.length;
  const completedCount = Object.values(checkedItems).filter(Boolean).length;
  const totalCount = existingCount + (stagedCount > 0 ? stagedCount : uncoveredCount);

  const getExportPayload = (
    scope: 'uncovered' | 'staged' | 'combined' | 'existing' | 'report',
    format: 'txt' | 'csv' | 'md' | 'json'
  ) => {
    let content = '';
    let filename = `test-export-${scope}.${format}`;
    let mimeType = 'text/plain';

    if (scope === 'uncovered') {
      if (format === 'csv') {
        mimeType = 'text/csv';
        const rows = parsedScenarios.map(s => 
          `"${(s.categoryLabel || '').replace(/"/g, '""')}","${(s.title || '').replace(/"/g, '""')}","${s.description.replace(/"/g, '""')}"`
        );
        content = `"Category","Title","Description"\n` + rows.join('\n');
      } else if (format === 'md') {
        mimeType = 'text/markdown';
        content = `# Newly Generated Uncovered Test Cases\n\n**Feature Scope:** ${targetFeature || 'N/A'}\n**Total Scenarios:** ${parsedScenarios.length}\n\n` + 
          parsedScenarios.map(s => `### [${s.categoryLabel}] ${s.title}\n- **Scenario:** ${s.description}\n`).join('\n');
      } else if (format === 'json') {
        mimeType = 'application/json';
        content = JSON.stringify({
          type: 'uncovered_test_cases',
          feature: targetFeature,
          total: parsedScenarios.length,
          scenarios: parsedScenarios.map(s => ({
            id: s.id,
            category: s.category,
            categoryLabel: s.categoryLabel,
            title: s.title,
            description: s.description
          }))
        }, null, 2);
      } else {
        content = uncoveredTestCases;
      }
    } else if (scope === 'staged') {
      const activeStaged = stagedGeneratedTests || uncoveredTestCases;
      if (format === 'csv') {
        mimeType = 'text/csv';
        const lines = activeStaged.split('\n').filter(l => l.trim().length > 0);
        content = `"ID","Test Scenario"\n` + lines.map((l, i) => `"STAGED_${i + 1}","${l.replace(/"/g, '""')}"`).join('\n');
      } else if (format === 'md') {
        mimeType = 'text/markdown';
        content = `# Staged Separate Generated Test Suite\n\n**Total Staged Tests:** ${stagedCount || parsedScenarios.length}\n\n${activeStaged}`;
      } else if (format === 'json') {
        mimeType = 'application/json';
        content = JSON.stringify({
          type: 'staged_generated_suite',
          total: stagedCount || parsedScenarios.length,
          tests: activeStaged.split('\n').filter(l => l.trim().length > 0)
        }, null, 2);
      } else {
        content = activeStaged;
      }
    } else if (scope === 'existing') {
      if (format === 'csv') {
        mimeType = 'text/csv';
        const lines = existingTestCases.split('\n').filter(l => l.trim().length > 0);
        content = `"ID","Existing Test Case"\n` + lines.map((l, i) => `"EX_${i + 1}","${l.replace(/"/g, '""')}"`).join('\n');
      } else if (format === 'md') {
        mimeType = 'text/markdown';
        content = `# Baseline Existing Test Cases\n\n${existingTestCases}`;
      } else if (format === 'json') {
        mimeType = 'application/json';
        content = JSON.stringify({
          type: 'baseline_existing_test_cases',
          total: existingCount,
          tests: existingTestCases.split('\n').filter(l => l.trim().length > 0)
        }, null, 2);
      } else {
        content = existingTestCases;
      }
    } else if (scope === 'combined') {
      const genPart = stagedGeneratedTests.trim() || uncoveredTestCases.trim();
      if (format === 'csv') {
        mimeType = 'text/csv';
        const exLines = existingTestCases.split('\n').filter(l => l.trim().length > 0);
        const genLines = genPart.split('\n').filter(l => l.trim().length > 0);
        const rows: string[] = [];
        exLines.forEach((l, i) => rows.push(`"Baseline","EX_${i + 1}","${l.replace(/"/g, '""')}"`));
        genLines.forEach((l, i) => rows.push(`"Newly Generated","GEN_${i + 1}","${l.replace(/"/g, '""')}"`));
        content = `"Origin","ID","Test Case"\n` + rows.join('\n');
      } else if (format === 'md') {
        mimeType = 'text/markdown';
        content = `# Complete Combined Test Suite\n\n## 1. Baseline Existing Test Cases (${existingCount})\n\n${existingTestCases || '_None_'}\n\n---\n\n## 2. Newly Generated Test Scenarios (${stagedCount || parsedScenarios.length})\n\n${genPart || '_None_'}`;
      } else if (format === 'json') {
        mimeType = 'application/json';
        content = JSON.stringify({
          type: 'combined_test_suite',
          baselineCount: existingCount,
          generatedCount: stagedCount || parsedScenarios.length,
          baseline: existingTestCases.split('\n').filter(l => l.trim().length > 0),
          generated: genPart.split('\n').filter(l => l.trim().length > 0)
        }, null, 2);
      } else {
        content = `=== 1. BASELINE EXISTING TEST CASES ===\n${existingTestCases}\n\n=== 2. NEWLY GENERATED TEST CASES ===\n${genPart}`;
      }
    } else if (scope === 'report') {
      filename = `coverage-audit-report.${format === 'json' ? 'json' : format === 'csv' ? 'csv' : 'md'}`;
      if (format === 'json') {
        mimeType = 'application/json';
        content = JSON.stringify({
          feature: targetFeature,
          coverageScore: coveragePercentage ?? (isFullyCovered ? 100 : 0),
          isFullyCovered,
          subsystems,
          coveredAreas,
          uncoveredAreas,
          recommendations
        }, null, 2);
      } else if (format === 'csv') {
        mimeType = 'text/csv';
        const rows = subsystems.map(s => 
          `"${s.name.replace(/"/g, '""')}","${s.status}","${s.coveredDimensions}/${s.totalDimensions}","${(s.uncoveredSummary || 'Fully Covered').replace(/"/g, '""')}"`
        );
        content = `"Subsystem","Status","Dimensions Covered","Gaps / Summary"\n` + rows.join('\n');
      } else {
        mimeType = 'text/markdown';
        content = `# QA Test Coverage Audit Report\n\n` +
          `**Feature Scope:** ${targetFeature}\n` +
          `**Coverage Score:** ${coveragePercentage ?? (isFullyCovered ? 100 : 0)}%\n` +
          `**Audit Status:** ${isFullyCovered ? '✅ 100% SATURATED (Zero Gaps)' : '⚠️ Action Required (Coverage Gaps Present)'}\n\n` +
          `## Subsystem Coverage Matrix\n\n` +
          subsystems.map(s => `- **${s.name}**: ${s.status === 'covered' ? '✅ Covered' : '⚠️ Partial'} (${s.coveredDimensions}/${s.totalDimensions} dimensions)`).join('\n') +
          `\n\n## Verified Covered Capabilities (${coveredAreas.length})\n` +
          coveredAreas.map(c => `- ${c}`).join('\n') +
          `\n\n## Uncovered Gap Areas (${uncoveredAreas.length})\n` +
          (uncoveredAreas.length > 0 ? uncoveredAreas.map(u => `- ${u}`).join('\n') : '_None - 100% covered_') +
          `\n\n## Recommended Hardening Actions\n` +
          recommendations.map(r => `### ${r.title} (${r.categoryLabel})\n${r.advice}\n`).join('\n');
      }
    }

    return { content, filename, mimeType };
  };

  const downloadCustomFile = (
    scope: 'uncovered' | 'staged' | 'combined' | 'existing' | 'report',
    format: 'txt' | 'csv' | 'md' | 'json'
  ) => {
    const { content, filename, mimeType } = getExportPayload(scope, format);
    if (!content.trim()) {
      alert('No test data available for the selected export scope.');
      return;
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyCustomContent = (
    scope: 'uncovered' | 'staged' | 'combined' | 'existing' | 'report',
    format: 'txt' | 'csv' | 'md' | 'json'
  ) => {
    const { content } = getExportPayload(scope, format);
    if (!content.trim()) {
      alert('No test data available for the selected export scope.');
      return;
    }
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = (format: 'txt' | 'csv' | 'md') => {
    downloadCustomFile('uncovered', format);
  };

  const coverageScore = useMemo(() => {
    if (!hasAnalyzed) {
      return totalCount > 0 ? Math.round((existingCount / totalCount) * 100) : (existingCount > 0 ? 100 : 0);
    }
    if (isFullyCovered || parsedScenarios.length === 0) {
      return 100;
    }
    if (typeof coveragePercentage === 'number') {
      return coveragePercentage;
    }
    return totalCount > 0 ? Math.round((existingCount / totalCount) * 100) : 0;
  }, [hasAnalyzed, isFullyCovered, parsedScenarios.length, coveragePercentage, existingCount, totalCount]);

  const priorityDistribution = useMemo(() => {
    return availableCategories
      .filter(c => c.count > 0)
      .map(c => {
        const meta = getCategoryMeta(c.category);
        return {
          name: c.label,
          value: c.count,
          color: meta.color
        };
      });
  }, [availableCategories]);

  const categoryComparison = useMemo(() => {
    return availableCategories.map((c, idx) => {
      const weights = [0.35, 0.25, 0.2, 0.2];
      const weight = weights[idx % weights.length];
      return {
        category: c.label,
        existing: Math.round(existingCount * weight),
        gaps: c.count
      };
    });
  }, [availableCategories, existingCount]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-300 p-4 sm:p-6 md:p-8 font-sans selection:bg-indigo-500/30">
      <div className="max-w-7xl mx-auto flex flex-col gap-6">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-zinc-900/60 border border-zinc-800/80 rounded-2xl px-6 py-4 backdrop-blur-md gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600/90 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/10 border border-indigo-400/20">
              <ListChecks className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                Test Coverage Analyzer
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">AI Engine</span>
              </h1>
              <p className="text-xs text-zinc-400">Discover hidden edge cases and missing test scenarios instantly</p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {(existingCount > 0 || stagedCount > 0 || uncoveredTestCases) && (
              <button
                onClick={() => setExportModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-300 text-xs rounded-lg transition-colors border border-indigo-500/30 font-medium"
                title="Export or download test suites in multiple formats"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Suite</span>
              </button>
            )}
            <button
              onClick={handleClearAll}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800/60 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs rounded-lg transition-colors border border-zinc-700/50"
              title="Clear form inputs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </header>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-zinc-800/80 pb-3">
          <button
            onClick={() => setActiveTab('workbench')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'workbench'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
            }`}
          >
            <ListChecks className="w-4 h-4" />
            <span>Analyzer Workbench</span>
          </button>
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Coverage Metrics Dashboard</span>
            {uncoveredCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px]">
                {uncoveredCount} Gaps
              </span>
            )}
          </button>
        </div>

        {activeTab === 'dashboard' ? (
          <div className="flex flex-col gap-6 animate-fadeIn">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Est. Coverage Score</span>
                  <Activity className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white">{coverageScore}%</span>
                  <span className="text-xs text-emerald-400 font-medium">
                    {coverageScore > 70 ? 'Strong' : 'Needs Review'}
                  </span>
                </div>
                <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-3 overflow-hidden">
                  <div 
                    className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${coverageScore}%` }}
                  />
                </div>
              </div>

              <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Existing Test Cases</span>
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white">{existingCount}</span>
                  <span className="text-xs text-zinc-400">test scenarios</span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-3">Active baseline test suite</p>
              </div>

              <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Uncovered Gaps</span>
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-amber-300">{uncoveredCount}</span>
                  <span className="text-xs text-zinc-400">risk areas</span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-3">Identified by AI analysis</p>
              </div>

              <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold uppercase tracking-wider">Resolved Gaps</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-emerald-400">{completedCount}</span>
                  <span className="text-xs text-zinc-400">of {uncoveredCount} checked</span>
                </div>
                <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-3 overflow-hidden">
                  <div 
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${uncoveredCount > 0 ? (completedCount / uncoveredCount) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Category Breakdown Bar Chart */}
              <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800/80 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-sm font-bold text-white">Category Coverage & Gaps Breakdown</h3>
                  </div>
                  <span className="text-xs text-zinc-400">Existing vs Gaps</span>
                </div>
                <div className="h-[280px] w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryComparison}>
                      <XAxis dataKey="category" stroke="#71717a" fontSize={11} tickLine={false} />
                      <YAxis stroke="#71717a" fontSize={11} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px', fontSize: '12px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                      <Bar dataKey="existing" name="Existing Tests" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="gaps" name="Identified Gaps" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Priority Distribution Pie Chart */}
              <div className="lg:col-span-5 bg-zinc-900 border border-zinc-800/80 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <PieIcon className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-sm font-bold text-white">Risk & Priority Distribution</h3>
                  </div>
                  <span className="text-xs text-zinc-400">By Severity</span>
                </div>
                <div className="h-[280px] w-full flex items-center justify-center">
                  {priorityDistribution.length === 0 ? (
                    <div className="text-xs text-zinc-500 text-center px-4">
                      Run an analysis in the Workbench tab to view category and risk distribution metrics.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={priorityDistribution}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={92}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {priorityDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value: any, name: any) => [
                            `${value} scenarios (${uncoveredCount > 0 ? Math.round((Number(value) / uncoveredCount) * 100) : 0}%)`,
                            name
                          ]}
                          contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px', fontSize: '12px' }}
                        />
                        <Legend 
                          formatter={(value: string) => {
                            const item = priorityDistribution.find(p => p.name === value);
                            return <span className="text-zinc-300 text-[11px]">{value} ({item ? item.value : 0})</span>;
                          }}
                          wrapperStyle={{ fontSize: '11px' }} 
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Recommendations / Actionable Summary */}
            <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-sm font-bold text-white">
                    {includeBusinessScenarios && includeTechnicalScenarios 
                      ? 'AI 360° Domain & Technical Quality Recommendations' 
                      : includeBusinessScenarios 
                        ? 'AI Quality & Domain Recommendations' 
                        : 'AI Technical Quality & Hardening Recommendations'}
                  </h3>
                </div>
                <span className="text-[11px] text-zinc-400">
                  {targetFeature ? `Tailored for: ${targetFeature.slice(0, 30)}${targetFeature.length > 30 ? '...' : ''}` : 'Domain-Adaptive'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {activeRecommendations.map((rec, idx) => {
                  const meta = getCategoryMeta(rec.category || 'core');
                  const IconComponent = meta.icon;
                  return (
                    <div 
                      key={idx} 
                      className="p-4 rounded-xl bg-zinc-950/60 border border-zinc-800/80 hover:border-zinc-700 transition-all flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-2 font-semibold" style={{ color: meta.color }}>
                          <IconComponent className="w-4 h-4" />
                          <span>{idx + 1}. {rec.title}</span>
                        </div>
                      </div>
                      <span className={`inline-block w-fit text-[10px] font-semibold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}>
                        {rec.categoryLabel || meta.label}
                      </span>
                      <p className="text-zinc-300 leading-relaxed text-[11px]">
                        {rec.advice}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Presets Toolbar */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>Load Quick Examples:</span>
              </div>
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                {PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleApplyPreset(preset)}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-indigo-600/20 hover:text-indigo-300 hover:border-indigo-500/40 border border-zinc-700/60 text-zinc-300 transition-all flex items-center gap-1"
                  >
                    <span>{preset.name}</span>
                    <ChevronRight className="w-3 h-3 opacity-60" />
                  </button>
                ))}
              </div>
            </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Inputs */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            
            {/* Target Feature Input Card */}
            <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 flex flex-col gap-3 shadow-xl">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-400" />
                  Target Feature / Scope
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-500">{targetFeature.length} chars</span>
                  <input
                    type="file"
                    ref={featureFileInputRef}
                    onChange={(e) => handleFileUpload(e, 'feature')}
                    className="hidden"
                    accept=".txt,.md,.spec"
                  />
                  <button
                    onClick={() => featureFileInputRef.current?.click()}
                    className="p-1 hover:bg-zinc-800 text-zinc-400 hover:text-indigo-400 rounded transition-colors text-xs flex items-center gap-1"
                    title="Upload feature description file"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Upload</span>
                  </button>
                </div>
              </div>

              <textarea
                className="w-full p-4 bg-zinc-950/70 border border-zinc-800 rounded-xl text-zinc-200 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 text-sm leading-relaxed resize-y transition-all min-h-[110px]"
                rows={4}
                value={targetFeature}
                onChange={(e) => setTargetFeature(e.target.value)}
                placeholder="Describe the feature capabilities, business logic, endpoints, or requirements..."
              />
            </div>

            {/* Test Cases Workspace (Baseline vs Staged Separate vs Combined) */}
            <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 flex flex-col gap-3 shadow-xl">
              
              {/* Workspace Tab Selector & Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-1.5 p-1 bg-zinc-950/80 rounded-xl border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setActiveTestTab('existing')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTestTab === 'existing'
                        ? 'bg-zinc-800 text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Baseline Tests</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-900 text-zinc-300 font-mono">
                      {existingCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTestTab('staged')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all relative ${
                      activeTestTab === 'staged'
                        ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <FolderPlus className={`w-3.5 h-3.5 ${stagedCount > 0 ? 'text-emerald-400' : 'text-zinc-500'}`} />
                    <span>Newly Generated</span>
                    {stagedCount > 0 ? (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold">
                        {stagedCount}
                      </span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-900 text-zinc-500 font-mono">
                        0
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTestTab('combined')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTestTab === 'combined'
                        ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Layers2 className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Combined Suite</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-900 text-zinc-300 font-mono">
                      {existingCount + (stagedCount || parsedScenarios.length)}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <input
                    type="file"
                    ref={testCasesFileInputRef}
                    onChange={(e) => handleFileUpload(e, activeTestTab === 'staged' ? 'staged' : 'testCases')}
                    className="hidden"
                    accept=".txt,.md,.csv,.test"
                  />
                  <button
                    onClick={() => testCasesFileInputRef.current?.click()}
                    className="p-1 hover:bg-zinc-800 text-zinc-400 hover:text-indigo-400 rounded transition-colors text-xs flex items-center gap-1"
                    title={`Upload into ${activeTestTab === 'staged' ? 'Staged Generated' : 'Baseline'} suite`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Upload</span>
                  </button>

                  {activeTestTab === 'staged' && stagedGeneratedTests && (
                    <button
                      onClick={handleClearStaged}
                      className="p-1 hover:bg-zinc-800 text-zinc-500 hover:text-rose-400 rounded transition-colors text-xs flex items-center gap-1"
                      title="Clear staged generated test cases"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Clear</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Tab 1: Baseline Existing Test Cases */}
              {activeTestTab === 'existing' && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span className="text-[11px] text-zinc-400">Original Baseline Test Suite (Preserved untouched):</span>
                    <span className="text-[11px] text-indigo-400 font-mono">{existingCount} test cases</span>
                  </div>
                  <textarea
                    className="w-full p-4 bg-zinc-950/70 border border-zinc-800 rounded-xl text-zinc-200 placeholder-zinc-600 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 resize-y transition-all min-h-[220px]"
                    rows={9}
                    value={existingTestCases}
                    onChange={(e) => setExistingTestCases(e.target.value)}
                    placeholder="Paste baseline existing test cases (one per line, bullet list, or plaintext format)..."
                  />
                </div>
              )}

              {/* Tab 2: Staged Newly Generated Test Cases (Separate Workspace) */}
              {activeTestTab === 'staged' && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs bg-emerald-950/30 border border-emerald-800/40 rounded-lg px-3 py-2 text-emerald-300">
                    <div className="flex items-center gap-2">
                      <FolderPlus className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span className="text-xs font-medium">
                        Newly Generated Window ({stagedCount} tests automatically added across checks)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => copyCustomContent('staged', 'txt')}
                        className="text-[11px] px-2 py-0.5 bg-emerald-900/40 hover:bg-emerald-900/70 rounded text-emerald-200 border border-emerald-700/50"
                      >
                        Copy
                      </button>
                      <button
                        onClick={() => downloadCustomFile('staged', 'txt')}
                        className="text-[11px] px-2 py-0.5 bg-emerald-900/40 hover:bg-emerald-900/70 rounded text-emerald-200 border border-emerald-700/50"
                      >
                        Download
                      </button>
                    </div>
                  </div>
                  <textarea
                    className="w-full p-4 bg-zinc-950/70 border border-emerald-800/40 rounded-xl text-zinc-200 placeholder-zinc-600 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 resize-y transition-all min-h-[220px]"
                    rows={9}
                    value={stagedGeneratedTests}
                    onChange={(e) => setStagedGeneratedTests(e.target.value)}
                    placeholder="Newly generated test cases are automatically added here after every check. Your baseline tests remain completely untouched."
                  />
                </div>
              )}

              {/* Tab 3: Combined Test Suite Preview */}
              {activeTestTab === 'combined' && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs bg-indigo-950/30 border border-indigo-800/40 rounded-lg px-3 py-2 text-indigo-300">
                    <div className="flex items-center gap-2">
                      <Layers2 className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                      <span className="text-xs font-medium">
                        Unified Combined Suite ({existingCount} Baseline + {stagedCount || parsedScenarios.length} Newly Generated)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => copyCustomContent('combined', 'txt')}
                        className="text-[11px] px-2 py-0.5 bg-indigo-900/40 hover:bg-indigo-900/70 rounded text-indigo-200 border border-indigo-700/50"
                      >
                        Copy Combined
                      </button>
                      <button
                        onClick={() => setExportModalOpen(true)}
                        className="text-[11px] px-2 py-0.5 bg-indigo-900/40 hover:bg-indigo-900/70 rounded text-indigo-200 border border-indigo-700/50"
                      >
                        Export Options
                      </button>
                    </div>
                  </div>
                  <div className="w-full p-4 bg-zinc-950/90 border border-indigo-800/30 rounded-xl text-zinc-300 font-mono text-xs leading-relaxed overflow-y-auto max-h-[250px] whitespace-pre-wrap">
                    {`# === 1. BASELINE EXISTING TEST CASES (${existingCount}) ===\n` + 
                     (existingTestCases.trim() || '_No baseline tests provided_\n') + 
                     `\n\n# === 2. NEWLY GENERATED & STAGED SCENARIOS (${stagedCount || parsedScenarios.length}) ===\n` + 
                     (stagedGeneratedTests.trim() || uncoveredTestCases.trim() || '_No newly generated test cases available_')}
                  </div>
                </div>
              )}

              {/* Analysis Scope Configuration */}
              <div className="bg-zinc-950/70 border border-zinc-800 rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-bold text-zinc-200">Analysis Coverage Facets</span>
                  </div>
                  
                  {/* Preset quick buttons */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIncludeBusinessScenarios(true);
                        setIncludeTechnicalScenarios(true);
                      }}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all ${
                        includeBusinessScenarios && includeTechnicalScenarios
                          ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50 shadow-sm'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      360° Both
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIncludeBusinessScenarios(true);
                        setIncludeTechnicalScenarios(false);
                      }}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all ${
                        includeBusinessScenarios && !includeTechnicalScenarios
                          ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50 shadow-sm'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      Domain Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIncludeBusinessScenarios(false);
                        setIncludeTechnicalScenarios(true);
                      }}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all ${
                        !includeBusinessScenarios && includeTechnicalScenarios
                          ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50 shadow-sm'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      Technical Only
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {/* Facet 1: Real Business & Domain Scenarios */}
                  <div 
                    onClick={() => {
                      if (includeBusinessScenarios && !includeTechnicalScenarios) {
                        // Keep at least one active
                        setIncludeTechnicalScenarios(true);
                        setIncludeBusinessScenarios(false);
                      } else {
                        setIncludeBusinessScenarios(!includeBusinessScenarios);
                      }
                    }}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${
                      includeBusinessScenarios 
                        ? 'bg-indigo-950/40 border-indigo-500/50 shadow-inner' 
                        : 'bg-zinc-900/60 border-zinc-800/80 opacity-60 hover:opacity-90'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 border ${
                        includeBusinessScenarios 
                          ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/40' 
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}>
                        <Briefcase className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-zinc-100 truncate">
                            Domain & Business Spectrum
                          </span>
                          <span className="text-[10px] font-medium text-indigo-400 bg-indigo-500/10 px-1.5 py-0.2 rounded border border-indigo-500/20">
                            Full Domain Scope
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          Missing core user journeys, business calculation rules, operational conditions, and domain state mechanics.
                        </p>
                      </div>
                    </div>

                    <label 
                      onClick={(e) => e.stopPropagation()} 
                      className="relative inline-flex items-center cursor-pointer ml-3 flex-shrink-0"
                    >
                      <input 
                        type="checkbox" 
                        checked={includeBusinessScenarios} 
                        onChange={(e) => {
                          const nextVal = e.target.checked;
                          if (!nextVal && !includeTechnicalScenarios) {
                            setIncludeTechnicalScenarios(true);
                          }
                          setIncludeBusinessScenarios(nextVal);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>

                  {/* Facet 2: Pure Technical & Code-Level QA */}
                  <div 
                    onClick={() => {
                      if (includeTechnicalScenarios && !includeBusinessScenarios) {
                        // Keep at least one active
                        setIncludeBusinessScenarios(true);
                        setIncludeTechnicalScenarios(false);
                      } else {
                        setIncludeTechnicalScenarios(!includeTechnicalScenarios);
                      }
                    }}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${
                      includeTechnicalScenarios 
                        ? 'bg-purple-950/40 border-purple-500/50 shadow-inner' 
                        : 'bg-zinc-900/60 border-zinc-800/80 opacity-60 hover:opacity-90'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 border ${
                        includeTechnicalScenarios 
                          ? 'bg-purple-600/30 text-purple-300 border-purple-500/40' 
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}>
                        <Code className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-zinc-100 truncate">
                            Technical & Code-Level QA Spectrum
                          </span>
                          <span className="text-[10px] font-medium text-purple-400 bg-purple-500/10 px-1.5 py-0.2 rounded border border-purple-500/20">
                            Full Technical Scope
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          Missing baseline API flows, input schema defense, negative/error paths, boundary limits, and async sync.
                        </p>
                      </div>
                    </div>

                    <label 
                      onClick={(e) => e.stopPropagation()} 
                      className="relative inline-flex items-center cursor-pointer ml-3 flex-shrink-0"
                    >
                      <input 
                        type="checkbox" 
                        checked={includeTechnicalScenarios} 
                        onChange={(e) => {
                          const nextVal = e.target.checked;
                          if (!nextVal && !includeBusinessScenarios) {
                            setIncludeBusinessScenarios(true);
                          }
                          setIncludeTechnicalScenarios(nextVal);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <button
                onClick={() => handleAnalyze()}
                disabled={loading || !existingTestCases.trim() || !targetFeature.trim()}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white py-3.5 px-6 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all mt-1 disabled:bg-zinc-800 disabled:text-zinc-600 disabled:shadow-none cursor-pointer disabled:cursor-not-allowed group"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-indigo-200" />
                    <span>
                      {includeBusinessScenarios && includeTechnicalScenarios
                        ? 'Analyzing 360° Business & Technical Coverage Gaps...'
                        : includeBusinessScenarios
                          ? 'Analyzing Real Business & Domain Coverage Gaps...'
                          : 'Analyzing Technical & Code-Level QA Edge Cases...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Search className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    <span>
                      {includeBusinessScenarios && includeTechnicalScenarios
                        ? 'Check Uncovered Test Cases (360° Both)'
                        : includeBusinessScenarios
                          ? 'Check Domain & Business Test Cases'
                          : 'Check Technical & Code-Level QA'}
                    </span>
                  </>
                )}
              </button>
            </div>

          </div>

          {/* Right Column: Output & Suggestions */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            
            <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 flex flex-col gap-4 shadow-xl min-h-[500px]">
              
              {/* Output Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Uncovered Scenarios
                  </h2>
                  {parsedScenarios.length > 0 && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {parsedScenarios.length} Found
                    </span>
                  )}
                </div>

                {/* Actions: Gherkin, Copy & Export */}
                {uncoveredTestCases && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={handleGenerateGherkin}
                      disabled={generatingGherkin}
                      className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/30 transition-colors disabled:opacity-50"
                      title="Generate Gherkin BDD Feature File"
                    >
                      {generatingGherkin ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-400" />}
                      <span>Gherkin</span>
                    </button>

                    <button
                      onClick={copyToClipboard}
                      className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                      title="Copy to clipboard"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      onClick={() => setExportModalOpen(true)}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 transition-colors"
                      title="Open full Export Suite dialog"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Export</span>
                    </button>

                    <div className="flex items-center bg-zinc-800/90 rounded-lg p-0.5 border border-zinc-700/60">
                      <button
                        onClick={() => downloadFile('txt')}
                        className="text-[11px] px-1.5 py-0.5 text-zinc-400 hover:text-zinc-200 transition-colors"
                        title="Download as TXT"
                      >
                        TXT
                      </button>
                      <button
                        onClick={() => downloadFile('csv')}
                        className="text-[11px] px-1.5 py-0.5 text-zinc-400 hover:text-zinc-200 transition-colors border-l border-zinc-700/60"
                        title="Download as CSV"
                      >
                        CSV
                      </button>
                      <button
                        onClick={() => downloadFile('md')}
                        className="text-[11px] px-1.5 py-0.5 text-zinc-400 hover:text-zinc-200 transition-colors border-l border-zinc-700/60"
                        title="Download as Markdown"
                      >
                        MD
                      </button>
                      <button
                        onClick={() => downloadCustomFile('uncovered', 'json')}
                        className="text-[11px] px-1.5 py-0.5 text-zinc-400 hover:text-zinc-200 transition-colors border-l border-zinc-700/60"
                        title="Download as JSON"
                      >
                        JSON
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Category Filter Chips & Search Bar */}
              {parsedScenarios.length > 0 && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-3">
                    <div className="relative flex-grow">
                      <Filter className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        placeholder="Filter scenarios..."
                        className="w-full pl-9 pr-3 py-1.5 bg-zinc-950/80 border border-zinc-800 rounded-lg text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex items-center bg-zinc-950 rounded-lg p-0.5 border border-zinc-800 text-xs">
                      <button
                        onClick={() => setViewMode('cards')}
                        className={`px-2.5 py-1 rounded-md transition-colors ${viewMode === 'cards' ? 'bg-zinc-800 text-indigo-300 font-medium' : 'text-zinc-500'}`}
                      >
                        Interactive
                      </button>
                      <button
                        onClick={() => setViewMode('markdown')}
                        className={`px-2.5 py-1 rounded-md transition-colors ${viewMode === 'markdown' ? 'bg-zinc-800 text-indigo-300 font-medium' : 'text-zinc-500'}`}
                      >
                        Markdown
                      </button>
                    </div>
                  </div>

                  {/* Category Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                    <button
                      onClick={() => setSelectedCategory('all')}
                      className={`px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap ${
                        selectedCategory === 'all' 
                          ? 'bg-zinc-800 text-white font-medium border border-zinc-700' 
                          : 'text-zinc-400 hover:text-zinc-200 bg-zinc-950/60 border border-zinc-800/80'
                      }`}
                    >
                      <span>All</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-700/60 text-zinc-300">{parsedScenarios.length}</span>
                    </button>

                    {availableCategories.map((catItem) => {
                      const meta = getCategoryMeta(catItem.category);
                      const IconComponent = meta.icon;
                      const isSelected = selectedCategory === catItem.category;
                      return (
                        <button
                          key={catItem.category}
                          onClick={() => setSelectedCategory(catItem.category)}
                          className={`px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                            isSelected 
                              ? meta.activeChipClass 
                              : 'text-zinc-400 hover:text-zinc-200 bg-zinc-950/60 border border-zinc-800/80'
                          }`}
                        >
                          <IconComponent className="w-3 h-3" style={{ color: meta.color }} />
                          <span>{catItem.label}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                            {catItem.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Content Body */}
              <div className="flex-grow flex flex-col">
                {loading ? (
                  <div className="flex flex-col items-center justify-center flex-grow py-16 gap-3 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                    <p className="text-sm text-zinc-400 font-medium">Cross-referencing test scope against real-world business scenarios & feature definition...</p>
                    <p className="text-xs text-zinc-600 max-w-xs">Analyzing revenue & billing logic, compliance audit trails, fraud vectors, and system boundary edge cases.</p>
                  </div>
                ) : errorMessage ? (
                  <div className="flex flex-col items-center justify-center flex-grow py-14 gap-4 text-center border border-rose-500/30 rounded-xl bg-rose-950/20 p-6">
                    <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div className="max-w-md">
                      <h3 className="text-sm font-semibold text-rose-300">Analysis Temporarily Unavailable</h3>
                      <p className="text-xs text-rose-200/80 mt-1 leading-relaxed">
                        {errorMessage}
                      </p>
                    </div>
                    <button
                      onClick={() => handleAnalyze()}
                      disabled={loading || !existingTestCases.trim() || !targetFeature.trim()}
                      className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-rose-600/20 transition-colors cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Retry Analysis</span>
                    </button>
                  </div>
                ) : !uncoveredTestCases && !hasAnalyzed ? (
                  <div className="flex flex-col items-center justify-center flex-grow py-16 gap-3 text-center border-2 border-dashed border-zinc-800/80 rounded-xl bg-zinc-950/30 p-6">
                    <div className="w-12 h-12 rounded-full bg-zinc-800/50 flex items-center justify-center text-zinc-500">
                      <Sparkles className="w-6 h-6 text-indigo-400/60" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-300">No Analysis Executed Yet</h3>
                      <p className="text-xs text-zinc-500 max-w-sm mt-1">
                        Select a quick example above or paste your feature scope and existing test cases to discover uncovered test scenarios.
                      </p>
                    </div>
                  </div>
                ) : isFullyCovered || parsedScenarios.length === 0 ? (
                  <div className="flex flex-col flex-grow py-6 px-4 sm:px-6 gap-5 border border-emerald-500/30 rounded-xl bg-emerald-950/15 overflow-y-auto max-h-[550px]">
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shadow-lg shadow-emerald-500/10 flex-shrink-0">
                        <CheckCircle2 className="w-7 h-7" />
                      </div>
                      <div className="flex-grow">
                        <div className="flex items-center justify-center sm:justify-start gap-2">
                          <h3 className="text-base font-bold text-emerald-200">100% Scope Coverage Achieved</h3>
                          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Zero Gaps
                          </span>
                        </div>
                        <p className="text-xs text-emerald-400/90 mt-1 leading-relaxed">
                          Your existing test suite comprehensively covers all functional paths, real-world domain mechanics, edge cases, and technical QA requirements for this feature.
                        </p>
                      </div>
                    </div>

                    {/* Subsystems Breakdown */}
                    {subsystems.length > 0 && (
                      <div className="flex flex-col gap-2.5 bg-zinc-950/80 border border-emerald-500/25 rounded-xl p-4">
                        <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                          <span className="flex items-center gap-1.5">
                            <Layers className="w-4 h-4 text-emerald-400" />
                            Architectural Subsystems Verified ({subsystems.length})
                          </span>
                          <span className="text-[11px] text-zinc-400 font-normal">All architectural modules satisfied</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                          {subsystems.map((sub, idx) => (
                            <div key={idx} className="flex items-start justify-between gap-2 text-xs text-zinc-300 bg-zinc-900/80 p-2.5 rounded-lg border border-zinc-800">
                              <div className="flex items-start gap-2 min-w-0">
                                <Check className="w-3.5 h-3.5 text-emerald-400 mt-0.5 flex-shrink-0" />
                                <span className="font-medium text-zinc-200 truncate">{sub.name}</span>
                              </div>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex-shrink-0 font-mono">
                                100%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {coveredAreas.length > 0 && (
                      <div className="flex flex-col gap-2.5 bg-zinc-950/70 border border-emerald-500/20 rounded-xl p-4">
                        <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-emerald-400" />
                            Verified Scope Areas ({coveredAreas.length})
                          </span>
                          <span className="text-[11px] text-zinc-400 font-normal">Cross-referenced against test suite</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                          {coveredAreas.map((area, idx) => (
                            <div key={idx} className="flex items-start gap-2 text-xs text-zinc-300 bg-zinc-900/80 p-2.5 rounded-lg border border-zinc-800">
                              <Check className="w-3.5 h-3.5 text-emerald-400 mt-0.5 flex-shrink-0" />
                              <span className="leading-snug">{area}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-emerald-500/20 text-xs text-zinc-400">
                      <span>Want to analyze additional feature scope?</span>
                      <button
                        onClick={() => {
                          setTargetFeature(prev => prev + '\n- Advanced Telemetry & Pit Stop Strategy\n- Dynamic weather transition mechanics');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-200 border border-emerald-500/30 transition-colors cursor-pointer"
                      >
                        + Expand Feature Scope
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Subsystems Decomposition Banner */}
                    {subsystems.length > 0 && (
                      <div className="mb-3 bg-zinc-950/70 border border-zinc-800 rounded-xl p-3 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 font-semibold text-zinc-200">
                            <Layers className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Architectural Subsystems Matrix ({subsystems.length})</span>
                          </div>
                          <button
                            onClick={() => setShowSubsystemsView(!showSubsystemsView)}
                            className="text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors underline"
                          >
                            {showSubsystemsView ? 'Hide Subsystems' : 'Show Subsystems'}
                          </button>
                        </div>

                        {showSubsystemsView && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            {subsystems.map((sub, idx) => {
                              const isCov = sub.status === 'covered';
                              const isPart = sub.status === 'partial';
                              return (
                                <div 
                                  key={idx} 
                                  className={`p-2.5 rounded-lg border text-xs flex flex-col gap-1.5 ${
                                    isCov 
                                      ? 'bg-emerald-950/20 border-emerald-500/30' 
                                      : isPart 
                                        ? 'bg-amber-950/20 border-amber-500/30' 
                                        : 'bg-rose-950/20 border-rose-500/30'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-semibold text-zinc-200 truncate">{sub.name}</span>
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                                      isCov 
                                        ? 'bg-emerald-500/20 text-emerald-300' 
                                        : isPart 
                                          ? 'bg-amber-500/20 text-amber-300' 
                                          : 'bg-rose-500/20 text-rose-300'
                                    }`}>
                                      {isCov ? 'Covered' : isPart ? `${sub.coveredDimensions}/${sub.totalDimensions} Dimensions` : 'Gap Detected'}
                                    </span>
                                  </div>
                                  {sub.uncoveredSummary && (
                                    <p className="text-[11px] text-zinc-400 line-clamp-2">
                                      {sub.uncoveredSummary}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Covered vs Gaps summary banner if available */}
                    {coveredAreas.length > 0 && (
                      <div className="mb-3 bg-zinc-950/60 border border-zinc-800 rounded-xl p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1 text-emerald-400 font-medium">
                              <CheckCircle className="w-3.5 h-3.5" />
                              {coveredAreas.length} Scope Areas Verified
                            </span>
                            <span className="text-zinc-600">•</span>
                            <span className="flex items-center gap-1 text-amber-400 font-medium">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              {parsedScenarios.length} Gaps Detected
                            </span>
                          </div>
                          <button
                            onClick={() => setShowCoveredDetails(!showCoveredDetails)}
                            className="text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors underline"
                          >
                            {showCoveredDetails ? 'Hide Verified Scope' : 'View Verified Scope'}
                          </button>
                        </div>

                        {showCoveredDetails && (
                          <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-1.5 animate-fadeIn">
                            {coveredAreas.map((area, idx) => (
                              <div key={idx} className="flex items-center gap-1.5 text-[11px] text-zinc-400 bg-zinc-900/50 px-2 py-1 rounded">
                                <Check className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                                <span className="truncate">{area}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {viewMode === 'markdown' ? (
                      <div className="prose prose-invert prose-zinc max-w-none text-zinc-300 text-sm leading-relaxed p-4 bg-zinc-950/60 rounded-xl border border-zinc-800/60 overflow-y-auto max-h-[550px]">
                        <Markdown>{uncoveredTestCases}</Markdown>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 overflow-y-auto max-h-[550px] pr-1">
                        {filteredScenarios.length === 0 ? (
                          <div className="p-8 text-center text-xs text-zinc-500">No scenarios match your search filter or category.</div>
                        ) : (
                          filteredScenarios.map((scenario) => {
                            const meta = getCategoryMeta(scenario.category);
                            const IconComponent = meta.icon;
                            return (
                              <div
                                key={scenario.id}
                                onClick={() => toggleCheck(scenario.id)}
                                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 group ${
                                  scenario.completed 
                                    ? 'bg-zinc-950/40 border-zinc-800/50 opacity-60' 
                                    : 'bg-zinc-950/80 border-zinc-800/80 hover:border-indigo-500/40 hover:bg-zinc-950'
                                }`}
                              >
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleCheck(scenario.id);
                                  }}
                                  className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center transition-colors flex-shrink-0 ${
                                    scenario.completed 
                                      ? 'bg-indigo-600 text-white' 
                                      : 'border border-zinc-700 group-hover:border-indigo-500 text-transparent'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>

                                <div className="flex-grow text-xs leading-relaxed">
                                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}>
                                      <IconComponent className="w-2.5 h-2.5" />
                                      {scenario.categoryLabel || meta.label}
                                    </span>
                                  </div>

                                  {scenario.title ? (
                                    <div>
                                      <span className={`font-semibold ${scenario.completed ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                                        {scenario.title}
                                      </span>
                                      <p className={`mt-1 ${scenario.completed ? 'line-through text-zinc-600' : 'text-zinc-300'}`}>
                                        {scenario.description}
                                      </p>
                                    </div>
                                  ) : (
                                    <p className={scenario.completed ? 'line-through text-zinc-600' : 'text-zinc-300'}>
                                      {scenario.description}
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleGenerateTestData(scenario);
                                    }}
                                    disabled={generatingDataForId === scenario.id}
                                    className="flex items-center gap-1 px-2.5 py-1 bg-zinc-800 hover:bg-emerald-600/30 hover:text-emerald-300 text-zinc-400 text-[11px] rounded-lg transition-colors border border-zinc-700/60"
                                    title="Generate AI Test Data, Mock Payloads, and DB Fixtures"
                                  >
                                    {generatingDataForId === scenario.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                                    ) : (
                                      <Sparkles className="w-3 h-3 text-emerald-400" />
                                    )}
                                    <span className="hidden sm:inline">Data</span>
                                  </button>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleGenerateTestCode(scenario);
                                    }}
                                    disabled={generatingCodeForId === scenario.id}
                                    className="flex items-center gap-1 px-2.5 py-1 bg-zinc-800 hover:bg-indigo-600/30 hover:text-indigo-300 text-zinc-400 text-[11px] rounded-lg transition-colors border border-zinc-700/60"
                                    title="Generate Automated Test Code (Jest/Playwright)"
                                  >
                                    {generatingCodeForId === scenario.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin text-indigo-400" />
                                    ) : (
                                      <Sparkles className="w-3 h-3 text-indigo-400" />
                                    )}
                                    <span className="hidden sm:inline">Code</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

            </div>

          </div>

        </div>
        </div>
      )}

        {/* Footer */}
        <footer className="flex items-center justify-between text-[11px] text-zinc-600 border-t border-zinc-900 pt-4 px-2">
          <span>Test Coverage Engine • AI Studio</span>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Ready</span>
          </div>
        </footer>

      </div>

      {/* Gherkin BDD Modal */}
      {gherkinModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-bold text-white">Gherkin BDD Feature File</h3>
              </div>
              <button
                onClick={() => setGherkinModalOpen(false)}
                className="text-zinc-400 hover:text-white text-sm font-medium px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto font-mono text-xs text-zinc-300 whitespace-pre-wrap bg-zinc-950/80 m-6 rounded-xl border border-zinc-800/80 leading-relaxed">
              {gherkinContent}
            </div>
            <div className="px-6 py-4 border-t border-zinc-800 flex justify-end gap-3">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(gherkinContent);
                  alert('Copied Gherkin feature file to clipboard!');
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Copy Feature File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Test Code Modal */}
      {testCodeModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="text-base font-bold text-white">Automated Test Script</h3>
                  <p className="text-xs text-zinc-400 truncate max-w-md">{testCodeTitle}</p>
                </div>
              </div>
              <button
                onClick={() => setTestCodeModalOpen(false)}
                className="text-zinc-400 hover:text-white text-sm font-medium px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto font-mono text-xs text-zinc-300 whitespace-pre-wrap bg-zinc-950/80 m-6 rounded-xl border border-zinc-800/80 leading-relaxed">
              {testCodeContent}
            </div>
            <div className="px-6 py-4 border-t border-zinc-800 flex justify-end gap-3">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(testCodeContent);
                  alert('Copied test script to clipboard!');
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Copy Test Script
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Test Data Modal */}
      {testDataModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold text-white">AI Test Data & Mock Payloads</h3>
                  <p className="text-xs text-zinc-400 truncate max-w-md">{testDataTitle}</p>
                </div>
              </div>
              <button
                onClick={() => setTestDataModalOpen(false)}
                className="text-zinc-400 hover:text-white text-sm font-medium px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto font-mono text-xs text-zinc-300 whitespace-pre-wrap bg-zinc-950/80 m-6 rounded-xl border border-zinc-800/80 leading-relaxed">
              {testDataContent}
            </div>
            <div className="px-6 py-4 border-t border-zinc-800 flex justify-end gap-3">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(testDataContent);
                  alert('Copied test data and mock payloads to clipboard!');
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Copy Test Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export & Download Suite Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <FileDown className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Export & Download Test Suite</h3>
                  <p className="text-xs text-zinc-400">Export your test cases, separate staged suites, or complete audit reports</p>
                </div>
              </div>
              <button
                onClick={() => setExportModalOpen(false)}
                className="text-zinc-400 hover:text-white text-xs font-semibold px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors"
              >
                Close
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex flex-col gap-5">
              
              {/* Step 1: Choose Export Scope */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  1. Choose Content / Scope to Export
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  
                  <button
                    type="button"
                    onClick={() => setExportScope('uncovered')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                      exportScope === 'uncovered'
                        ? 'bg-indigo-600/20 border-indigo-500/60 text-white shadow-sm ring-1 ring-indigo-500/50'
                        : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">Newly Generated Only</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">
                        {parsedScenarios.length} items
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-tight">Latest uncovered scenarios identified by AI</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('staged')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                      exportScope === 'staged'
                        ? 'bg-emerald-600/20 border-emerald-500/60 text-white shadow-sm ring-1 ring-emerald-500/50'
                        : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">Staged Separate Suite</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                        {stagedCount || parsedScenarios.length} items
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-tight">Dedicated new suite kept separate from baseline</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('combined')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                      exportScope === 'combined'
                        ? 'bg-purple-600/20 border-purple-500/60 text-white shadow-sm ring-1 ring-purple-500/50'
                        : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">Full Combined Suite</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono">
                        {existingCount + (stagedCount || parsedScenarios.length)} items
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-tight">Baseline + Newly Generated unified suite</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('existing')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                      exportScope === 'existing'
                        ? 'bg-zinc-700/50 border-zinc-500 text-white shadow-sm ring-1 ring-zinc-500/50'
                        : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">Baseline Tests Only</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                        {existingCount} items
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-tight">Original baseline test cases provided</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportScope('report')}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 sm:col-span-2 ${
                      exportScope === 'report'
                        ? 'bg-amber-600/20 border-amber-500/60 text-white shadow-sm ring-1 ring-amber-500/50'
                        : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-200">Full Coverage Audit Report</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">
                        {coveragePercentage ?? (isFullyCovered ? 100 : 0)}% Score
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-tight">Executive QA summary with subsystem matrix, verified domains, gaps, and recommendations</p>
                  </button>
                </div>
              </div>

              {/* Step 2: Choose Export Format */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  2. Choose File Format
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'txt', label: '.TXT Plaintext', desc: 'Standard text & bullet points' },
                    { id: 'csv', label: '.CSV Spreadsheet', desc: 'Columns for Jira/TestRail/Excel' },
                    { id: 'md', label: '.MD Markdown', desc: 'Formatted tables & checklists' },
                    { id: 'json', label: '.JSON Data', desc: 'Machine-readable test schema' }
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setExportFormat(fmt.id as any)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        exportFormat === fmt.id
                          ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                          : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="text-xs font-bold text-zinc-200">{fmt.label}</div>
                      <div className="text-[10px] text-zinc-500">{fmt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 3: Output Preview */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    3. Output Preview ({getExportPayload(exportScope, exportFormat).filename})
                  </label>
                  <span className="text-[11px] font-mono text-zinc-500">
                    {getExportPayload(exportScope, exportFormat).content.length} characters
                  </span>
                </div>
                <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl font-mono text-xs text-zinc-300 max-h-[220px] overflow-y-auto whitespace-pre-wrap leading-relaxed select-all">
                  {getExportPayload(exportScope, exportFormat).content || '_No data available for this selection_'}
                </div>
              </div>

            </div>

            {/* Modal Actions */}
            <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-3">
              <div className="text-xs text-zinc-400">
                Ready to download as <span className="font-mono text-zinc-200 font-semibold">{getExportPayload(exportScope, exportFormat).filename}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyCustomContent(exportScope, exportFormat)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy to Clipboard'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadCustomFile(exportScope, exportFormat)}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-lg shadow-indigo-600/20"
                >
                  <FileDown className="w-4 h-4" />
                  <span>Download File</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

