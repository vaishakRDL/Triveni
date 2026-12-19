const env = require('../config/env');
const logger = require('../utils/logger');
const { PERMISSIONS } = require('../config/constants');
const chatbotRepository = require('../repositories/chatbot.repository');
const dashboardService = require('./dashboard.service');

/**
 * Triveni AI Assistant.
 *
 * Every question goes through the same pipeline:
 *   1. detect which topics it is about (machines, downtime, planning, quality, ...) and the period,
 *   2. pull a small live snapshot for those topics from the DB - only for modules the user's role
 *      can already see (same permission codes as the REST routes, so the bot never leaks data),
 *   3. answer:
 *      - with Claude, when AI is enabled (CHATBOT_AI_ENABLED / ANTHROPIC_API_KEY, see env.js) - it
 *        writes the reply from the snapshot plus the project knowledge below;
 *      - otherwise (or if the Claude call fails) with the built-in rule-based writer, so the
 *        assistant still works on an offline plant network with no API key.
 */

// ---------------------------------------------------------------------------------------------
// Project knowledge - used by the rule engine for "what is / how do I" questions and given to
// Claude as background.
// ---------------------------------------------------------------------------------------------

const MODULES = [
  {
    key: 'dashboard',
    name: 'Dashboard',
    path: '/dashboard',
    permission: PERMISSIONS.DASHBOARD_VIEW,
    about:
      'Live floor view: one card per machine with status (Running / Idle / Down), current-shift produced vs target, efficiency, OEE, runtime and downtime minutes. Click a card for Machine Details (production and downtime trends).',
  },
  {
    key: 'productionPlans',
    name: 'Production Plans',
    path: '/production-plans',
    permission: PERMISSIONS.PRODUCTION_PLAN_VIEW,
    about:
      'Upload the production order Excel (or fetch from the Production Plan API). Rows are validated, given an Order Plan Number and turned into production orders.',
  },
  {
    key: 'planning',
    name: 'Machine Planning',
    path: '/planning',
    permission: PERMISSIONS.PLANNING_VIEW,
    about:
      'Assign order lines to machines and shifts, set the sequence, and track each line from Not Started to Running to Completed. The unassigned list is the planning backlog.',
  },
  {
    key: 'quality',
    name: 'Quality',
    path: '/quality',
    permission: PERMISSIONS.QUALITY_VIEW,
    about:
      'First-piece (FPI) and last-piece (LPI) inspections, inspection plans, defect catalogue, observations and CAPA. An approved LPI can be released to finished-goods inventory.',
  },
  {
    key: 'inventory',
    name: 'Inventory',
    path: '/inventory',
    permission: PERMISSIONS.INVENTORY_VIEW,
    about:
      'Finished-goods stock in kg by item, size, lot, warehouse and location. Transactions, holds, transfers, adjustments, dispatch and the stock ledger.',
  },
  {
    key: 'reports',
    name: 'Reports',
    path: '/reports',
    permission: PERMISSIONS.REPORT_VIEW,
    about:
      'Production report and Runtime report, filterable by date range, machine and shift, grouped by shift / day / week, with machine drill-down and Excel / PDF export.',
  },
  {
    key: 'downtime',
    name: 'Downtime & Configuration',
    path: '/configuration',
    permission: PERMISSIONS.DOWNTIME_VIEW,
    about:
      'Downtime reasons master and checklists. Operators start and end downtime from the Operator app; open downtime shows the machine as Down on the dashboard.',
  },
  {
    key: 'masters',
    name: 'Masters',
    path: '/master',
    permission: PERMISSIONS.MASTER_DATA_VIEW,
    about: 'Machines, shifts, items, customers, customer-item mapping and warehouses.',
  },
  {
    key: 'users',
    name: 'Users & Roles',
    path: '/users',
    permission: PERMISSIONS.USER_MANAGE,
    about: 'User accounts, roles and the permissions each role has.',
  },
];

/** Suggested questions shown as chips when the chat opens, grouped like the sidebar. */
const SUGGESTIONS = [
  { category: 'Machines', permission: PERMISSIONS.DASHBOARD_VIEW, questions: ['Which machines are running right now?', 'Which machines are down?', 'Show machine efficiency and OEE'] },
  { category: 'Downtime', permission: PERMISSIONS.DASHBOARD_VIEW, questions: ["What is today's downtime?", 'Top downtime reasons this week', 'Which machine had the most downtime this month?'] },
  { category: 'Planning', permission: PERMISSIONS.PLANNING_VIEW, questions: ["What is today's production plan status?", 'How many order lines are unassigned?', 'Planned vs produced by machine this week'] },
  { category: 'Production', permission: PERMISSIONS.DASHBOARD_VIEW, questions: ["How much did we produce today?", 'Give me a summary of the plant today'] },
  { category: 'Quality', permission: PERMISSIONS.QUALITY_VIEW, questions: ['How many inspections are pending?', 'Quality summary for this week'] },
  { category: 'Inventory', permission: PERMISSIONS.INVENTORY_VIEW, questions: ['What is the current finished goods stock?', 'Which items have the most stock?'] },
  { category: 'Reports', permission: PERMISSIONS.REPORT_VIEW, questions: ['What reports are available?', 'How do I export a production report?'] },
  { category: 'About this app', permission: null, questions: ['What can this application do?', 'What modules can I access?'] },
];

// ---------------------------------------------------------------------------------------------
// Intent + period detection
// ---------------------------------------------------------------------------------------------

// Leading \b only, so stems like "inspect" / "produc" also match "inspections" / "production".
const TOPIC_KEYWORDS = {
  machines: /\b(machine|running|idle|oee|efficien|utili[sz]|floor|live)/,
  downtime: /\b(down|breakdown|stoppage|stopped|reason|loss)/,
  planning: /\b(plan|schedul|assign|unassigned|backlog|order|lines?\b|sequence|pending planning)/,
  production: /\b(produc|output|target|quantity|qty|kg\b|tonnage)/,
  quality: /\b(quality|inspect|fpi|lpi|reject|rework|defect|capa|approv|observation)/,
  inventory: /\b(inventory|stock|warehouse|dispatch|finished goods|fg\b|ledger|transfer)/,
  reports: /\b(report|export|excel|pdf|download)/,
  help: /\b(what can|help|modules?\b|features?\b|how (do|to|can)|where|about|access|application|app\b|project|system|explain)/,
  summary: /\b(summary|overview|everything|overall|plant today|kpis?\b)/,
};

function detectTopics(text) {
  const q = text.toLowerCase();
  const topics = new Set(Object.keys(TOPIC_KEYWORDS).filter((t) => TOPIC_KEYWORDS[t].test(q)));
  // "summary" alone (or with only "production") means the whole plant; "quality summary" etc. stays on its topic.
  const specific = ['machines', 'downtime', 'planning', 'quality', 'inventory', 'reports'].some((t) => topics.has(t));
  if (topics.has('summary') && !specific) ['machines', 'downtime', 'planning', 'production', 'quality', 'inventory'].forEach((t) => topics.add(t));
  // Downtime questions always need the machine list too (to name machines that are down right now).
  if (topics.has('downtime')) topics.add('machines');
  return topics;
}

function detectPeriod(text) {
  const q = text.toLowerCase();
  if (/\b(month|monthly|30 days)\b/.test(q)) return { days: 30, label: 'the last 30 days' };
  if (/\b(week|weekly|7 days)\b/.test(q)) return { days: 7, label: 'the last 7 days' };
  return { days: 1, label: 'today' };
}

const isGreeting = (text) => /^\s*(hi|hello|hey|hii+|good (morning|afternoon|evening)|namaste)\b[\s!.]*$/i.test(text);

// ---------------------------------------------------------------------------------------------
// Data snapshot (permission-aware)
// ---------------------------------------------------------------------------------------------

function can(user, permission) {
  return !permission || (user.permissions || []).includes(permission);
}

/** Pulls only the data the question needs and the user may see. Each block fails independently -
 * one broken query never takes the whole answer down. */
async function buildSnapshot(topics, period, user) {
  const snapshot = { period: period.label, generatedAt: new Date().toISOString(), denied: [] };
  const tasks = [];
  const add = (key, permission, fn) => {
    if (!can(user, permission)) {
      snapshot.denied.push(key);
      return;
    }
    tasks.push(
      fn()
        .then((value) => {
          snapshot[key] = value;
        })
        .catch((err) => {
          logger.warn(`chatbot: could not load ${key}: ${err.message}`);
          snapshot[key] = { error: 'unavailable' };
        })
    );
  };

  const needsMachines = topics.has('machines') || topics.has('production');
  if (needsMachines) add('machines', PERMISSIONS.DASHBOARD_VIEW, () => dashboardService.getMachineLiveStatus());
  if (topics.has('production') || topics.has('planning')) add('summary', PERMISSIONS.DASHBOARD_VIEW, () => dashboardService.getSummary());
  if (topics.has('downtime')) {
    add('downtime', PERMISSIONS.DASHBOARD_VIEW, async () => {
      const [byReason, byMachine, open] = await Promise.all([
        chatbotRepository.downtimeByReason(period.days),
        chatbotRepository.downtimeByMachine(period.days),
        chatbotRepository.openDowntimes(),
      ]);
      return { byReason, byMachine, open };
    });
  }
  if (topics.has('planning') || topics.has('production')) add('planning', PERMISSIONS.PLANNING_VIEW, () => chatbotRepository.planningStatus(period.days));
  if (topics.has('quality')) add('quality', PERMISSIONS.QUALITY_VIEW, () => chatbotRepository.qualityStatus(period.days));
  if (topics.has('inventory')) add('inventory', PERMISSIONS.INVENTORY_VIEW, () => chatbotRepository.inventoryStatus());

  await Promise.all(tasks);
  return snapshot;
}

/** If the question names a machine (by code or name), narrow the machine list to it. Codes can
 * contain punctuation ("CTL-2 (Rottary)"), so they're matched with alphanumeric lookarounds rather
 * than \b, and the short form before any space/bracket ("CTL-2") counts too. */
function filterMachinesByMention(machines, text) {
  if (!Array.isArray(machines)) return null;
  const q = text.toLowerCase();
  const mentions = (token) =>
    !!token && new RegExp(`(?<![a-z0-9])${escapeRegex(token)}(?![a-z0-9])`).test(q);
  const hits = machines.filter((m) => {
    const code = (m.machineCode || '').toLowerCase().trim();
    const shortCode = code.split(/[\s(]/)[0];
    const name = (m.machineName || '').toLowerCase().trim();
    return mentions(code) || mentions(shortCode) || mentions(name);
  });
  return hits.length ? hits : null;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------------------------------------------------------------------------------------------
// Rule-based answer writer (no AI needed)
// ---------------------------------------------------------------------------------------------

const fmt = (n, digits = 0) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: digits });
const minutesText = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
const machineLabel = (m) => `${m.machineName}${m.machineCode ? ` (${m.machineCode})` : ''}`;

/** Produced kg vs target kg for the current shift. (The live-status API's own efficiencyPercent
 * divides a sheets/slits count by planned kg, so it is recomputed here in kg, the same way the
 * dashboard's MachineCard does.) */
function efficiencyKg(m) {
  return m.targetQty > 0 ? Math.min(100, Math.round(((Number(m.producedWeight) || 0) / m.targetQty) * 1000) / 10) : 0;
}

function liveState(m) {
  if (m.isDown) return 'Down';
  return m.status === 'Running' ? 'Running' : 'Idle';
}

function answerMachines(machines, question) {
  if (!Array.isArray(machines)) return null;
  if (!machines.length) return '**Machines:** no active machines are configured yet.';
  const focus = filterMachinesByMention(machines, question);
  const list = focus || machines;
  const q = question.toLowerCase();

  if (focus) {
    return focus
      .map((m) => {
        const lines = [
          `**${machineLabel(m)}** is **${liveState(m)}**${m.isDown && m.activeDowntimeReason ? ` (reason: ${m.activeDowntimeReason})` : ''}.`,
          `- Current shift: ${m.currentShift ? m.currentShift.name || m.currentShift.code : 'no shift running now'}`,
          `- Produced / target this shift: ${fmt(m.producedWeight, 2)} / ${fmt(m.targetQty, 2)} kg (${fmt(m.producedQty)} pcs, efficiency ${fmt(efficiencyKg(m), 1)}%)`,
          `- OEE: ${m.oeePercent == null ? 'n/a (no shift running)' : `${fmt(m.oeePercent, 1)}%`}`,
          `- Today: runtime ${minutesText(m.runtimeMinutes)}, downtime ${minutesText(m.downtimeMinutes)}`,
        ];
        return lines.join('\n');
      })
      .join('\n\n');
  }

  const running = list.filter((m) => liveState(m) === 'Running');
  const down = list.filter((m) => liveState(m) === 'Down');
  const idle = list.filter((m) => liveState(m) === 'Idle');
  const out = [`**Machines right now:** ${running.length} running, ${idle.length} idle, ${down.length} down (of ${list.length}).`];

  const wantsDown = /\bdown|breakdown|stopped\b/.test(q);
  const wantsRunning = /\brunning\b/.test(q);
  const wantsEff = /efficien|oee|utili/.test(q);

  if (down.length && (wantsDown || !wantsRunning)) {
    out.push('', '**Down:**', ...down.map((m) => `- ${machineLabel(m)}${m.activeDowntimeReason ? ` - ${m.activeDowntimeReason}` : ''}`));
  }
  if (running.length && (wantsRunning || (!wantsDown && !wantsEff))) {
    out.push('', '**Running:**', ...running.map((m) => `- ${machineLabel(m)} - ${fmt(m.producedWeight, 2)} / ${fmt(m.targetQty, 2)} kg this shift`));
  }
  if (wantsEff) {
    const ranked = [...list].sort((a, b) => (b.oeePercent ?? -1) - (a.oeePercent ?? -1));
    out.push(
      '',
      '**Efficiency / OEE (current shift):**',
      ...ranked.map(
        (m) => `- ${machineLabel(m)}: efficiency ${fmt(efficiencyKg(m), 1)}%, OEE ${m.oeePercent == null ? 'n/a' : `${fmt(m.oeePercent, 1)}%`}`
      )
    );
  }
  return out.join('\n');
}

function answerDowntime(dt, periodLabel) {
  if (!dt || dt.error) return dt?.error ? '**Downtime:** data is unavailable right now.' : null;
  const total = dt.byReason.reduce((s, r) => s + r.minutes, 0);
  const events = dt.byReason.reduce((s, r) => s + r.events, 0);
  const out = [`**Downtime for ${periodLabel}:** ${minutesText(total)} across ${events} event(s).`];
  if (dt.open.length) {
    out.push('', '**Down right now:**', ...dt.open.map((d) => `- ${d.machineName} (${d.machineCode}) - ${d.reason}, ${minutesText(d.minutesSoFar)} so far`));
  }
  if (dt.byReason.length) {
    out.push('', '**Top reasons:**', ...dt.byReason.slice(0, 5).map((r) => `- ${r.reason}: ${minutesText(r.minutes)} (${r.events}x)`));
  }
  if (dt.byMachine.length) {
    out.push('', '**Most affected machines:**', ...dt.byMachine.slice(0, 5).map((m) => `- ${m.machineName} (${m.machineCode}): ${minutesText(m.minutes)} (${m.events}x)`));
  }
  if (!events) out.push('No downtime was logged in this period.');
  return out.join('\n');
}

function answerPlanning(p, summary, periodLabel) {
  if (!p || p.error) return p?.error ? '**Planning:** data is unavailable right now.' : null;
  const t = p.totals;
  const out = [
    `**Machine planning for ${periodLabel}:** ${t.totalLines} order line(s) scheduled - ${t.completed} completed, ${t.running} running, ${t.notStarted} not started.`,
    `- Planned ${fmt(t.plannedKg, 2)} kg, produced ${fmt(t.producedKg, 2)} kg${t.plannedKg ? ` (${fmt((t.producedKg / t.plannedKg) * 100, 1)}%)` : ''}`,
    `- ${t.unassigned} of these line(s) have no machine yet; overall backlog: ${p.backlog.unassignedLines} unassigned line(s), ${fmt(p.backlog.unassignedKg, 2)} kg waiting for a machine`,
  ];
  if (summary && !summary.error) {
    out.push(`- Order plans: ${summary.totalOrderPlans} total, ${summary.pendingPlanning} pending planning, ${summary.partiallyPlanned} partially planned`);
  }
  if (p.byMachine.length) {
    out.push('', '**By machine (planned vs produced):**', ...p.byMachine.map((m) => `- ${m.machineName} (${m.machineCode}): ${fmt(m.producedKg, 2)} / ${fmt(m.plannedKg, 2)} kg, ${m.completed}/${m.lines} lines done`));
  }
  return out.join('\n');
}

function answerProduction(summary, machines, planning) {
  const out = [];
  if (planning && !planning.error) {
    out.push(`**Production today:** ${fmt(planning.totals.producedKg, 2)} kg produced against ${fmt(planning.totals.plannedKg, 2)} kg scheduled.`);
  }
  if (summary && !summary.error) {
    out.push(
      `${planning && !planning.error ? '' : `**Scheduled for today:** ${fmt(summary.todaysProduction, 2)} kg. `}${summary.activeMachines} active machine(s), ${fmt(summary.machineUtilizationPercent, 1)}% in use, ${summary.machinesUnderMaintenance} under maintenance.`
    );
  }
  if (Array.isArray(machines) && machines.length) {
    const top = [...machines].sort((a, b) => b.producedWeight - a.producedWeight).slice(0, 5).filter((m) => m.producedWeight > 0);
    if (top.length) out.push('', '**Top producers this shift:**', ...top.map((m) => `- ${machineLabel(m)}: ${fmt(m.producedWeight, 2)} / ${fmt(m.targetQty, 2)} kg (${fmt(m.producedQty)} pcs)`));
  }
  return out.length ? out.join('\n') : null;
}

function answerQuality(qd, periodLabel) {
  if (!qd || qd.error) return qd?.error ? '**Quality:** data is unavailable right now.' : null;
  const s = qd.byStatus;
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  return [
    `**Quality for ${periodLabel}:** ${total} inspection(s).`,
    `- Approved: ${(s.APPROVED || 0) + (s.APPROVED_WITH_DEVIATION || 0)} (with deviation: ${s.APPROVED_WITH_DEVIATION || 0})`,
    `- Under inspection: ${s.UNDER_INSPECTION || 0}, on hold: ${s.HOLD || 0}, rework: ${s.REWORK_REQUIRED || 0}, rejected: ${s.REJECTED || 0}`,
    `- Quantity accepted ${fmt(qd.accepted, 2)}, rejected ${fmt(qd.rejected, 2)}, rework ${fmt(qd.rework, 2)}`,
    `- **Pending right now (all dates): ${qd.pendingNow}** - see Quality > Inspection Queue`,
  ].join('\n');
}

function answerInventory(inv) {
  if (!inv || inv.error) return inv?.error ? '**Inventory:** data is unavailable right now.' : null;
  const out = [
    `**Finished-goods stock:** ${fmt(inv.availableKg, 2)} kg available across ${inv.items} item(s); ${fmt(inv.reservedKg, 2)} kg reserved, ${fmt(inv.holdKg, 2)} kg on hold.`,
  ];
  if (inv.topItems.length) out.push('', '**Highest stock:**', ...inv.topItems.map((i) => `- ${i.itemCode}: ${fmt(i.availableKg, 2)} kg`));
  return out.join('\n');
}

function answerReports(user) {
  if (!can(user, PERMISSIONS.REPORT_VIEW)) return null;
  return [
    '**Reports available** (sidebar > Analytics > Reports):',
    '- **Production report** - planned vs produced by machine and shift',
    '- **Runtime report** - running, idle and downtime minutes per machine',
    '',
    'Pick a date range (or Today / This week / This month), optionally a machine and shift, choose grouping (shift / day / week), and click a machine row to drill down. Use the **Export** button for **Excel** or **PDF**.',
  ].join('\n');
}

function answerHelp(user) {
  const visible = MODULES.filter((m) => can(user, m.permission));
  return [
    'I am the **Triveni AI Assistant**. This is the Triveni Steel production planning and machine scheduling system. These are the modules you can open:',
    '',
    ...visible.map((m) => `- **${m.name}** (\`${m.path}\`) - ${m.about}`),
    '',
    'Ask me about live machine status, downtime, planning, production, quality, inventory or reports, for example *"Which machines are down?"* or *"Top downtime reasons this week"*.',
  ].join('\n');
}

function deniedNote(denied) {
  if (!denied.length) return null;
  return `_Some details were skipped because your role does not have access to: ${[...new Set(denied)].join(', ')}._`;
}

function ruleBasedAnswer({ question, topics, period, snapshot, user }) {
  const parts = [];
  const dataTopics = ['machines', 'downtime', 'planning', 'production', 'quality', 'inventory'];
  const onlyHelp = !dataTopics.some((t) => topics.has(t)) && !topics.has('reports');

  if (topics.has('downtime')) parts.push(answerDowntime(snapshot.downtime, period.label));
  else if (topics.has('machines')) parts.push(answerMachines(snapshot.machines, question));
  if (topics.has('downtime') && topics.has('summary')) parts.push(answerMachines(snapshot.machines, question));
  if (topics.has('planning')) parts.push(answerPlanning(snapshot.planning, snapshot.summary, period.label));
  if (topics.has('production') && !topics.has('planning')) parts.push(answerProduction(snapshot.summary, snapshot.machines, period.days === 1 ? snapshot.planning : null));
  else if (topics.has('production') && topics.has('summary')) parts.push(answerProduction(snapshot.summary, snapshot.machines, period.days === 1 ? snapshot.planning : null));
  if (topics.has('quality')) parts.push(answerQuality(snapshot.quality, period.label));
  if (topics.has('inventory')) parts.push(answerInventory(snapshot.inventory));
  if (topics.has('reports')) parts.push(answerReports(user));
  if (onlyHelp || (topics.has('help') && !parts.some(Boolean))) parts.push(answerHelp(user));

  parts.push(deniedNote(snapshot.denied));
  const text = parts.filter(Boolean).join('\n\n');
  if (text) return text;
  return [
    "I couldn't match that to anything in the system yet. Try asking about:",
    '- machines running / down, efficiency or OEE',
    "- today's / this week's downtime and reasons",
    '- production plan status, unassigned lines',
    '- quality inspections, inventory stock, reports',
  ].join('\n');
}

// ---------------------------------------------------------------------------------------------
// Claude (optional)
// ---------------------------------------------------------------------------------------------

let anthropicClient;
function getClient() {
  if (!anthropicClient) {
    const Anthropic = require('@anthropic-ai/sdk');
    // Zero-arg: resolves ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN / an `ant auth login` profile.
    anthropicClient = new Anthropic({ timeout: env.chatbot.timeoutMs, maxRetries: 1 });
  }
  return anthropicClient;
}

const SYSTEM_PROMPT = [
  'You are the Triveni AI Assistant, built into the Triveni Steel production planning & machine scheduling web application (React + Express + MariaDB).',
  'You help plant managers, planners, supervisors and quality staff understand live data and use the application.',
  '',
  'Application modules (sidebar):',
  ...MODULES.map((m) => `- ${m.name} (${m.path}): ${m.about}`),
  '',
  'Rules:',
  '- Answer ONLY from the JSON data snapshot supplied with each question and the module descriptions above. Never invent machines, numbers, reasons or features. If the data needed is not in the snapshot, say so and point the user to the screen where they can see it.',
  '- If the snapshot lists topics under "denied", the user\'s role cannot see that data: say so briefly, do not guess it.',
  '- Inventory quantities are in kg. Durations are in minutes; show them as hours and minutes when over 60.',
  '- Politely decline questions unrelated to this application or the plant, in one sentence.',
  '- Be concise: lead with the direct answer, then a short bullet list. Use Markdown (bold, bullets). No tables, no headings above level 3.',
].join('\n');

async function claudeAnswer({ question, history, snapshot, user }) {
  const client = getClient();
  const prior = (history || [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  // The API requires the conversation to start with a user turn.
  while (prior.length && prior[0].role !== 'user') prior.shift();

  const userTurn = [
    `User: ${user.fullName || 'User'} (role: ${user.roleCode || 'unknown'})`,
    `Live data snapshot (JSON):\n${JSON.stringify(snapshot)}`,
    `Question: ${question}`,
  ].join('\n\n');

  const response = await client.beta.messages.create({
    model: env.chatbot.model,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: SYSTEM_PROMPT,
    messages: [...prior, { role: 'user', content: userTurn }],
  });

  if (response.stop_reason === 'refusal') return null;
  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  return text || null;
}

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------

function getSuggestions(user) {
  return {
    aiEnabled: env.chatbot.aiEnabled,
    greeting: `Hello ${user.fullName ? user.fullName.split(' ')[0] : 'there'}! I'm your Triveni AI Assistant. Ask me about machines, downtime, planning, production, quality, inventory or reports.`,
    suggestions: SUGGESTIONS.filter((s) => can(user, s.permission)).map(({ category, questions }) => ({ category, questions })),
  };
}

async function ask({ question, history, user }) {
  const q = String(question || '').trim();
  if (isGreeting(q)) {
    return {
      answer: `Hello ${user.fullName ? user.fullName.split(' ')[0] : 'there'}! How can I help you today? You can ask me things like *"Which machines are down?"* or *"What is today's production plan status?"*`,
      source: 'rules',
      topics: [],
    };
  }

  const topics = detectTopics(q);
  const period = detectPeriod(q);

  // "How is HR-2 doing?" - no keyword, but it names a machine: treat it as a machine question.
  if (!topics.has('machines') && can(user, PERMISSIONS.DASHBOARD_VIEW)) {
    try {
      const machines = await dashboardService.getMachineLiveStatus();
      if (filterMachinesByMention(machines, q)) topics.add('machines');
    } catch (err) {
      logger.warn(`chatbot: machine lookup failed: ${err.message}`);
    }
  }
  // For Claude, a question with no recognised topic still gets a broad snapshot so it can answer
  // free-form questions; the rule engine just answers with help text in that case.
  const snapshotTopics = env.chatbot.aiEnabled && topics.size === 0
    ? new Set(['machines', 'downtime', 'planning', 'production', 'quality', 'inventory'])
    : topics;
  const snapshot = await buildSnapshot(snapshotTopics, period, user);

  if (env.chatbot.aiEnabled) {
    try {
      const answer = await claudeAnswer({ question: q, history, snapshot, user });
      if (answer) return { answer, source: 'ai', topics: [...topics] };
    } catch (err) {
      logger.warn(`chatbot: Claude call failed, using rule-based answer: ${err.message}`);
    }
  }

  return { answer: ruleBasedAnswer({ question: q, topics, period, snapshot, user }), source: 'rules', topics: [...topics] };
}

module.exports = { ask, getSuggestions, detectTopics, detectPeriod, ruleBasedAnswer };
