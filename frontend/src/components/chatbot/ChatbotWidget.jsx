import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Zoom from '@mui/material/Zoom';
import Fade from '@mui/material/Fade';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import InputBase from '@mui/material/InputBase';
import ButtonBase from '@mui/material/ButtonBase';
import { alpha, keyframes } from '@mui/material/styles';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloseIcon from '@mui/icons-material/Close';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import PrecisionManufacturingOutlinedIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import CalendarViewWeekOutlinedIcon from '@mui/icons-material/CalendarViewWeekOutlined';
import FactoryOutlinedIcon from '@mui/icons-material/FactoryOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import WarehouseOutlinedIcon from '@mui/icons-material/WarehouseOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useAuth } from '../../contexts/AuthContext';
import { getChatbotSuggestions, askChatbot } from '../../api/chatbot.api';
import ChatMarkdown from './ChatMarkdown';

const STORAGE_KEY = (userId) => `tiveni.chatbot.${userId}`;
const GREETED_KEY = (userId) => `tiveni.chatbot.greeted.${userId}`;

// Brand gradient shared by the launcher, header, avatar and the user's own bubbles.
const brandGradient = (t) => `linear-gradient(135deg, ${t.palette.primary.main} 0%, ${t.palette.primary.dark} 100%)`;
const headerGradient = (t) => `linear-gradient(135deg, #0b2545 0%, ${t.palette.primary.dark} 55%, ${t.palette.primary.main} 100%)`;

const pulse = keyframes`
  0% { transform: scale(1); opacity: .55; }
  70% { transform: scale(1.55); opacity: 0; }
  100% { transform: scale(1.55); opacity: 0; }
`;
const bounce = keyframes`
  0%, 80%, 100% { transform: translateY(0); opacity: .4; }
  40% { transform: translateY(-4px); opacity: 1; }
`;

const CATEGORY_ICONS = {
  machines: PrecisionManufacturingOutlinedIcon,
  downtime: TimerOutlinedIcon,
  planning: CalendarViewWeekOutlinedIcon,
  production: FactoryOutlinedIcon,
  quality: FactCheckOutlinedIcon,
  inventory: WarehouseOutlinedIcon,
  reports: AssessmentOutlinedIcon,
};
const categoryIcon = (name) => CATEGORY_ICONS[String(name || '').toLowerCase()] || HelpOutlineIcon;

function loadMessages(userId) {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY(userId))) || [];
  } catch {
    return [];
  }
}

/** Gradient circle with the sparkle mark - the assistant's identity everywhere in the widget. */
function AssistantAvatar({ size = 30, online = false }) {
  return (
    <Box sx={{ position: 'relative', flexShrink: 0, width: size, height: size }}>
      <Box
        sx={(t) => ({
          width: size,
          height: size,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          color: '#fff',
          background: brandGradient(t),
          boxShadow: `0 3px 10px ${alpha(t.palette.primary.main, 0.35)}`,
          '& svg': { fontSize: size * 0.55 },
        })}
      >
        <AutoAwesomeIcon />
      </Box>
      {online && (
        <Box
          sx={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: size * 0.32,
            height: size * 0.32,
            borderRadius: '50%',
            bgcolor: '#22c55e',
            border: '2px solid #fff',
          }}
        />
      )}
    </Box>
  );
}

/**
 * Triveni AI Assistant - floating chat available on every page of the main layout.
 * On the Dashboard it greets the user ("Hello <name>!") once per browser session.
 * Answers come from POST /chatbot/ask (live data, filtered by the user's own permissions).
 */
export default function ChatbotWidget() {
  const { user } = useAuth();
  const location = useLocation();
  const userId = user?.id ?? 'anon';
  const firstName = (user?.fullName || '').split(' ')[0] || 'there';

  const [open, setOpen] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => loadMessages(userId));
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const { data: meta } = useQuery({
    queryKey: ['chatbot-suggestions', userId],
    queryFn: getChatbotSuggestions,
    enabled: !!user,
    staleTime: 10 * 60 * 1000,
  });

  const askMutation = useMutation({
    mutationFn: ({ question, history }) => askChatbot(question, history),
  });

  // Persist the conversation for this tab session so navigating between pages keeps it.
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY(userId), JSON.stringify(messages.slice(-40)));
    } catch {
      // storage unavailable - chat still works in memory
    }
  }, [messages, userId]);

  // "Hello <user>" bubble when the Dashboard opens - once per session, auto-hides after 10s.
  useEffect(() => {
    if (!user || !location.pathname.startsWith('/dashboard')) return undefined;
    let greeted = false;
    try {
      greeted = sessionStorage.getItem(GREETED_KEY(userId)) === '1';
    } catch {
      greeted = false;
    }
    if (greeted) return undefined;
    const showTimer = setTimeout(() => setShowGreeting(true), 800);
    const hideTimer = setTimeout(() => setShowGreeting(false), 10800);
    try {
      sessionStorage.setItem(GREETED_KEY(userId), '1');
    } catch {
      // ignore
    }
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [location.pathname, user, userId]);

  // Follow the conversation to its newest message; the welcome screen (no messages yet) stays at the top.
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = messages.length || askMutation.isPending ? scrollRef.current.scrollHeight : 0;
  }, [messages, askMutation.isPending, open, showSuggestions]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  const send = useCallback(
    (text) => {
      const question = String(text ?? input).trim();
      if (!question || askMutation.isPending) return;
      const history = messages.map(({ role, content }) => ({ role, content })).slice(-10);
      setMessages((prev) => [...prev, { role: 'user', content: question, at: Date.now() }]);
      setInput('');
      setShowSuggestions(false);
      askMutation.mutate(
        { question, history },
        {
          onSuccess: (data) =>
            setMessages((prev) => [...prev, { role: 'assistant', content: data.answer, source: data.source, at: Date.now() }]),
          onError: (err) =>
            setMessages((prev) => [
              ...prev,
              {
                role: 'assistant',
                content: `Sorry, I couldn't get an answer right now. ${err?.response?.data?.message || err?.message || ''}`.trim(),
                error: true,
                at: Date.now(),
              },
            ]),
        }
      );
    },
    [input, messages, askMutation]
  );

  const openChat = () => {
    setShowGreeting(false);
    setOpen(true);
  };

  const clearChat = () => {
    setMessages([]);
    setShowSuggestions(true);
  };

  if (!user) return null;

  const greetingText =
    meta?.greeting ||
    `Hello ${firstName}! I'm your Triveni AI Assistant. Ask me about machines, downtime, planning, production, quality, inventory or reports.`;
  const suggestions = meta?.suggestions || [];
  const hasConversation = messages.length > 0;
  const flatSuggestions = suggestions.flatMap((g) => g.questions.map((q) => ({ q, category: g.category })));

  return (
    <>
      {/* Greeting card ("Hello <user>") */}
      <Fade in={showGreeting && !open} unmountOnExit>
        <Paper
          elevation={0}
          onClick={openChat}
          sx={(t) => ({
            position: 'fixed',
            right: { xs: 16, sm: 24 },
            bottom: { xs: 88, sm: 96 },
            zIndex: t.zIndex.drawer + 2,
            width: 290,
            p: 1.75,
            pr: 4.5,
            borderRadius: 3,
            cursor: 'pointer',
            border: `1px solid ${alpha(t.palette.primary.main, 0.18)}`,
            boxShadow: `0 12px 32px ${alpha('#0b2545', 0.18)}`,
            // little pointer towards the launcher
            '&::after': {
              content: '""',
              position: 'absolute',
              right: 22,
              bottom: -7,
              width: 14,
              height: 14,
              bgcolor: 'background.paper',
              borderRight: `1px solid ${alpha(t.palette.primary.main, 0.18)}`,
              borderBottom: `1px solid ${alpha(t.palette.primary.main, 0.18)}`,
              transform: 'rotate(45deg)',
            },
          })}
        >
          <IconButton
            size="small"
            aria-label="Dismiss greeting"
            onClick={(e) => {
              e.stopPropagation();
              setShowGreeting(false);
            }}
            sx={{ position: 'absolute', top: 6, right: 6, color: 'text.secondary' }}
          >
            <CloseIcon sx={{ fontSize: 16 }} />
          </IconButton>
          <Stack direction="row" spacing={1.25} alignItems="flex-start">
            <AssistantAvatar size={34} online />
            <Box>
              <Typography variant="subtitle2" fontWeight={800}>
                Hello {firstName}! 👋
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.45, mt: 0.25 }}>
                I'm your AI assistant. Ask me about machines, downtime, planning and reports.
              </Typography>
              <Typography
                variant="caption"
                fontWeight={700}
                color="primary.main"
                sx={{ display: 'inline-flex', alignItems: 'center', mt: 0.5 }}
              >
                Start a chat <ChevronRightRoundedIcon sx={{ fontSize: 16 }} />
              </Typography>
            </Box>
          </Stack>
        </Paper>
      </Fade>

      {/* Launcher - gradient button with a soft pulsing halo */}
      <Zoom in={!open}>
        <Box sx={(t) => ({ position: 'fixed', right: { xs: 16, sm: 24 }, bottom: { xs: 16, sm: 24 }, zIndex: t.zIndex.drawer + 2 })}>
          <Box
            sx={(t) => ({
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              background: brandGradient(t),
              animation: `${pulse} 2.6s ease-out infinite`,
              pointerEvents: 'none',
            })}
          />
          <Tooltip title="Triveni AI Assistant" placement="left">
            <ButtonBase
              aria-label="Open AI assistant"
              onClick={openChat}
              sx={(t) => ({
                position: 'relative',
                width: 56,
                height: 56,
                borderRadius: '50%',
                color: '#fff',
                background: brandGradient(t),
                boxShadow: `0 10px 24px ${alpha(t.palette.primary.main, 0.45)}`,
                transition: 'transform .18s ease, box-shadow .18s ease',
                '&:hover': { transform: 'translateY(-2px) scale(1.04)', boxShadow: `0 14px 30px ${alpha(t.palette.primary.main, 0.55)}` },
              })}
            >
              <AutoAwesomeIcon />
            </ButtonBase>
          </Tooltip>
        </Box>
      </Zoom>

      {/* Chat panel */}
      <Zoom in={open} style={{ transformOrigin: 'bottom right' }} unmountOnExit>
        <Paper
          elevation={0}
          role="dialog"
          aria-label="Triveni AI Assistant"
          sx={(t) => ({
            position: 'fixed',
            zIndex: t.zIndex.drawer + 3,
            right: { xs: 0, sm: 24 },
            bottom: { xs: 0, sm: 24 },
            width: { xs: '100vw', sm: 420 },
            height: { xs: '100dvh', sm: 'min(660px, calc(100vh - 48px))' },
            display: 'flex',
            flexDirection: 'column',
            borderRadius: { xs: 0, sm: 4 },
            overflow: 'hidden',
            border: { sm: `1px solid ${alpha(t.palette.primary.main, 0.14)}` },
            boxShadow: `0 24px 60px ${alpha('#0b2545', 0.28)}`,
          })}
        >
          {/* Header */}
          <Box
            sx={(t) => ({
              position: 'relative',
              flexShrink: 0,
              px: 2,
              pt: 1.75,
              pb: 1.75,
              color: '#fff',
              background: headerGradient(t),
              overflow: 'hidden',
            })}
          >
            {/* soft decorative glow */}
            <Box
              sx={{
                position: 'absolute',
                right: -40,
                top: -60,
                width: 180,
                height: 180,
                borderRadius: '50%',
                bgcolor: 'rgba(255,255,255,0.08)',
              }}
            />
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ position: 'relative' }}>
              <Box sx={{ p: '2px', borderRadius: '50%', bgcolor: 'rgba(255,255,255,0.18)' }}>
                <AssistantAvatar size={36} online />
              </Box>
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography variant="subtitle1" fontWeight={800} lineHeight={1.2}>
                  Triveni AI Assistant
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.85, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#4ade80', display: 'inline-block' }} />
                  Online · {meta?.aiEnabled ? 'AI on live plant data' : 'live plant data'}
                </Typography>
              </Box>
              {[
                {
                  title: showSuggestions ? 'Hide suggestions' : 'Suggested questions',
                  icon: <LightbulbOutlinedIcon fontSize="small" />,
                  onClick: () => setShowSuggestions((s) => !s),
                },
                { title: 'Clear chat', icon: <DeleteSweepOutlinedIcon fontSize="small" />, onClick: clearChat },
                { title: 'Close', icon: <CloseIcon fontSize="small" />, onClick: () => setOpen(false) },
              ].map((a) => (
                <Tooltip key={a.title} title={a.title}>
                  <IconButton
                    size="small"
                    onClick={a.onClick}
                    aria-label={a.title}
                    sx={{ color: '#fff', bgcolor: 'rgba(255,255,255,0.10)', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}
                  >
                    {a.icon}
                  </IconButton>
                </Tooltip>
              ))}
            </Stack>
          </Box>

          {/* Messages */}
          <Box
            ref={scrollRef}
            sx={(t) => ({
              flexGrow: 1,
              minHeight: 0,
              overflowY: 'auto',
              px: 1.75,
              py: 2,
              bgcolor: t.palette.mode === 'dark' ? 'background.default' : '#f6f8fc',
              '&::-webkit-scrollbar': { width: 6 },
              '&::-webkit-scrollbar-thumb': { bgcolor: alpha(t.palette.text.primary, 0.15), borderRadius: 3 },
            })}
          >
            {!hasConversation && (
              <Stack alignItems="center" sx={{ textAlign: 'center', mb: 2.5, mt: 0.5 }}>
                <AssistantAvatar size={52} />
                <Typography variant="subtitle1" fontWeight={800} sx={{ mt: 1.25 }}>
                  Hi {firstName}, how can I help?
                </Typography>
                <Box sx={{ mt: 0.5, color: 'text.secondary', fontSize: 13.5, maxWidth: 330, '& p': { m: 0 } }}>
                  <ChatMarkdown text={greetingText} />
                </Box>
              </Stack>
            )}

            {/* Suggested questions - full cards before the conversation starts */}
            {showSuggestions && !hasConversation && suggestions.length > 0 && (
              <Stack spacing={1.5} sx={{ mb: 1 }}>
                {suggestions.map((group) => {
                  const Icon = categoryIcon(group.category);
                  return (
                    <Box key={group.category}>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75, color: 'text.secondary' }}>
                        <Icon sx={{ fontSize: 15 }} />
                        <Typography variant="caption" fontWeight={800} sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
                          {group.category}
                        </Typography>
                      </Stack>
                      <Stack spacing={0.75}>
                        {group.questions.map((q) => (
                          <ButtonBase
                            key={q}
                            onClick={() => send(q)}
                            disabled={askMutation.isPending}
                            sx={(t) => ({
                              justifyContent: 'space-between',
                              textAlign: 'left',
                              width: '100%',
                              px: 1.5,
                              py: 1,
                              borderRadius: 2,
                              bgcolor: 'background.paper',
                              border: `1px solid ${t.palette.divider}`,
                              fontSize: 13.5,
                              fontWeight: 500,
                              color: 'text.primary',
                              transition: 'border-color .15s, box-shadow .15s, transform .15s',
                              '&:hover': {
                                borderColor: alpha(t.palette.primary.main, 0.5),
                                boxShadow: `0 4px 12px ${alpha(t.palette.primary.main, 0.12)}`,
                                transform: 'translateY(-1px)',
                                '& .sg-arrow': { color: 'primary.main', transform: 'translateX(2px)' },
                              },
                            })}
                          >
                            {q}
                            <ChevronRightRoundedIcon
                              className="sg-arrow"
                              sx={{ fontSize: 18, color: 'text.disabled', transition: 'transform .15s, color .15s', ml: 1, flexShrink: 0 }}
                            />
                          </ButtonBase>
                        ))}
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>
            )}

            {messages.map((m, i) => (
              <Bubble key={`${m.at}-${i}`} role={m.role} error={m.error} at={m.at}>
                {m.role === 'assistant' ? (
                  <ChatMarkdown text={m.content} />
                ) : (
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {m.content}
                  </Typography>
                )}
              </Bubble>
            ))}

            {askMutation.isPending && (
              <Bubble role="assistant">
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Stack direction="row" spacing={0.5}>
                    {[0, 1, 2].map((d) => (
                      <Box
                        key={d}
                        sx={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          bgcolor: 'primary.main',
                          animation: `${bounce} 1.2s ${d * 0.15}s infinite ease-in-out`,
                        }}
                      />
                    ))}
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    Checking live data…
                  </Typography>
                </Stack>
              </Bubble>
            )}
          </Box>

          {/* Suggestions strip once the conversation has started */}
          {showSuggestions && hasConversation && flatSuggestions.length > 0 && (
            <Stack
              direction="row"
              spacing={0.75}
              sx={(t) => ({
                flexShrink: 0,
                px: 1.5,
                py: 1,
                overflowX: 'auto',
                borderTop: `1px solid ${t.palette.divider}`,
                bgcolor: 'background.paper',
                '&::-webkit-scrollbar': { height: 4 },
                '&::-webkit-scrollbar-thumb': { bgcolor: alpha(t.palette.text.primary, 0.15), borderRadius: 2 },
              })}
            >
              {flatSuggestions.map(({ q }) => (
                <ButtonBase
                  key={q}
                  onClick={() => send(q)}
                  disabled={askMutation.isPending}
                  sx={(t) => ({
                    flexShrink: 0,
                    px: 1.25,
                    py: 0.6,
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: 'primary.main',
                    bgcolor: alpha(t.palette.primary.main, 0.07),
                    border: `1px solid ${alpha(t.palette.primary.main, 0.2)}`,
                    whiteSpace: 'nowrap',
                    '&:hover': { bgcolor: alpha(t.palette.primary.main, 0.14) },
                  })}
                >
                  {q}
                </ButtonBase>
              ))}
            </Stack>
          )}

          {/* Composer */}
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            sx={(t) => ({
              flexShrink: 0,
              px: 1.5,
              pt: 1.25,
              pb: 1,
              bgcolor: 'background.paper',
              borderTop: `1px solid ${t.palette.divider}`,
            })}
          >
            <Stack
              direction="row"
              alignItems="flex-end"
              spacing={1}
              sx={(t) => ({
                pl: 1.75,
                pr: 0.75,
                py: 0.75,
                borderRadius: 3,
                border: `1px solid ${t.palette.divider}`,
                bgcolor: t.palette.mode === 'dark' ? alpha('#fff', 0.03) : '#f8fafc',
                transition: 'border-color .15s, box-shadow .15s',
                '&:focus-within': {
                  borderColor: t.palette.primary.main,
                  boxShadow: `0 0 0 3px ${alpha(t.palette.primary.main, 0.12)}`,
                  bgcolor: 'background.paper',
                },
              })}
            >
              <InputBase
                inputRef={inputRef}
                fullWidth
                multiline
                maxRows={4}
                placeholder="Ask about machines, downtime, planning…"
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, 1000))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                sx={{ fontSize: 14, py: 0.5 }}
              />
              <IconButton
                type="submit"
                disabled={!input.trim() || askMutation.isPending}
                aria-label="Send"
                sx={(t) => ({
                  width: 34,
                  height: 34,
                  flexShrink: 0,
                  color: '#fff',
                  background: brandGradient(t),
                  boxShadow: `0 4px 10px ${alpha(t.palette.primary.main, 0.35)}`,
                  '&:hover': { background: brandGradient(t), filter: 'brightness(1.08)' },
                  '&.Mui-disabled': { background: alpha(t.palette.text.primary, 0.12), color: alpha('#fff', 0.9), boxShadow: 'none' },
                })}
              >
                <ArrowUpwardRoundedIcon fontSize="small" />
              </IconButton>
            </Stack>
            <Typography variant="caption" color="text.disabled" sx={{ display: 'block', textAlign: 'center', mt: 0.75, fontSize: 11 }}>
              Enter to send · Shift + Enter for a new line
            </Typography>
          </Box>
        </Paper>
      </Zoom>
    </>
  );
}

function Bubble({ role, error, at, children }) {
  const mine = role === 'user';
  return (
    <Stack direction="row" spacing={1} justifyContent={mine ? 'flex-end' : 'flex-start'} alignItems="flex-end" sx={{ mb: 1.5 }}>
      {!mine && <AssistantAvatar size={26} />}
      <Box sx={{ maxWidth: '82%', minWidth: 0 }}>
        <Box
          sx={(t) => ({
            px: 1.5,
            py: 1,
            borderRadius: 3,
            borderBottomRightRadius: mine ? 6 : undefined,
            borderBottomLeftRadius: mine ? undefined : 6,
            background: mine ? brandGradient(t) : undefined,
            bgcolor: mine ? undefined : error ? alpha(t.palette.error.main, 0.08) : 'background.paper',
            color: mine ? '#fff' : error ? 'error.main' : 'text.primary',
            border: mine ? 'none' : `1px solid ${error ? alpha(t.palette.error.main, 0.3) : t.palette.divider}`,
            boxShadow: mine ? `0 4px 12px ${alpha(t.palette.primary.main, 0.25)}` : `0 1px 3px ${alpha('#0b2545', 0.06)}`,
            wordBreak: 'break-word',
            fontSize: 14,
            '& p:first-of-type': { mt: 0 },
            '& p:last-of-type': { mb: 0 },
          })}
        >
          {children}
        </Box>
        {at && (
          <Typography
            variant="caption"
            color="text.disabled"
            sx={{ display: 'block', mt: 0.4, px: 0.5, fontSize: 10.5, textAlign: mine ? 'right' : 'left' }}
          >
            {dayjs(at).format('hh:mm A')}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}
