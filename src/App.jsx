import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { db, auth, googleProvider } from './firebase';
import {
  Calendar,
  BookOpen,
  CheckSquare,
  StickyNote,
  Lock,
  Unlock,
  Plus,
  Trash2,
  Edit3,
  Pin,
  Search,
  RotateCcw,
  X,
  Clock,
  Shield,
  RefreshCw,
  ChevronRight,
  Users,
  Sparkles,
  Download,
  Cloud,
  LogOut
} from 'lucide-react';

// ==========================================
// INITIAL CONSTANTS & MOCK DATA
// ==========================================

const ALL_CLASSES_1_TO_15 = Array.from({ length: 15 }, (_, i) => `${i + 1}반`);

const INITIAL_D_DAYS = [
  { id: 'd1', title: '2학기 기말고사', date: '2026-12-14', category: '시험' },
  { id: 'd2', title: 'NEIS 마감', date: '2026-12-22', category: '행정' },
  { id: 'd3', title: '겨울방학식', date: '2026-12-31', category: '학사' }
];

const INITIAL_STICKY_NOTES = [
  {
    id: 'n1',
    title: '교무실 내선번호',
    content: '교무부: 101 / 학사부: 102 / 보건실: 119',
    color: 'yellow',
    pinned: true,
    updatedAt: '2026-12-01'
  },
  {
    id: 'n2',
    title: '수업 전 체크',
    content: '빔프로젝터 연결 및 학습지 인쇄 확인',
    color: 'mint',
    pinned: false,
    updatedAt: '2026-12-02'
  }
];

const INITIAL_NEIS_FALLBACK = [
  { id: 'neis-1', date: '2026-12-02', title: '학부모 공개수업', category: '행사', target: '전학년' },
  { id: 'neis-2', date: '2026-12-07', title: '2학기 2차 지필평가(1일차)', category: '시험', target: '1,2,3학년' },
  { id: 'neis-3', date: '2026-12-08', title: '2학기 2차 지필평가(2일차)', category: '시험', target: '1,2,3학년' },
  { id: 'neis-4', date: '2026-12-09', title: '2학기 2차 지필평가(3일차)', category: '시험', target: '1,2,3학년' },
  { id: 'neis-5', date: '2026-12-15', title: '교과별 성적 이의신청 마감', category: '평가', target: '전학년' },
  { id: 'neis-6', date: '2026-12-21', title: '학교생활기록부 입력 마감', category: '행정', target: '교원' },
  { id: 'neis-7', date: '2026-12-25', title: '성탄절', category: '공휴일', target: '전체' },
  { id: 'neis-8', date: '2026-12-30', title: '겨울방학식', category: '학사', target: '전학년' }
];

const INITIAL_GCALENDARS = [
  {
    id: 'c_fd2950a5db206028f00e503abce824bc1074a32219fa7e4ebf2900eefbed539a@group.calendar.google.com',
    name: '학교 업무용 캘린더',
    color: '#6366f1',
    enabled: true
  },
  {
    id: 'ko.south_korea#holiday@group.v.calendar.google.com',
    name: '대한민국 공휴일',
    color: '#ef4444',
    enabled: false
  }
];

const INITIAL_PROGRESS = [
  {
    id: 'p1',
    className: '1반',
    subject: '국어',
    history: [
      { id: 'h1', date: '2026-12-01', content: '3단원 설명하는 글쓰기 개요 작성 완료' },
      { id: 'h2', date: '2026-12-03', content: '모둠별 피드백 및 초고 수정 활동 진행' }
    ]
  },
  {
    id: 'p2',
    className: '2반',
    subject: '국어',
    history: [
      { id: 'h3', date: '2026-12-02', content: '3단원 핵심 개념 정리 및 활동지 풀이' }
    ]
  }
];

const INITIAL_COUNSELING = [
  {
    id: 'c1',
    studentName: '김민수',
    className: '1반',
    category: '학업',
    date: '2026-12-01',
    content: '기말고사 대비 국어 문법 파트 집중 학습 계획 수립함.'
  },
  {
    id: 'c2',
    studentName: '이서연',
    className: '2반',
    category: '진로',
    date: '2026-12-02',
    content: '특성화고 및 일반고 진학 관련 학부모 상담 요청 확인.'
  }
];

const INITIAL_TASKS = [
  { id: 't1', text: '2학기 기말고사 문제지 인쇄 의뢰', done: false, priority: '높음' },
  { id: 't2', text: '1반~3반 수행평가 점수 최종 확인', done: true, priority: '보통' },
  { id: 't3', text: '주간학습안내 가정통신문 발송', done: false, priority: '낮음' }
];

const STICKY_COLORS = {
  yellow: { bg: 'bg-amber-200', border: 'border-amber-300', text: 'text-amber-950', label: '노랑' },
  mint: { bg: 'bg-emerald-200', border: 'border-emerald-300', text: 'text-emerald-950', label: '민트' },
  lavender: { bg: 'bg-violet-200', border: 'border-violet-300', text: 'text-violet-950', label: '라벤더' },
  coral: { bg: 'bg-rose-200', border: 'border-rose-300', text: 'text-rose-950', label: '코랄' }
};

// Firestore 문서 경로 (단일 사용자 통합 문서)
const DASHBOARD_DOC_REF = doc(db, 'dashboards', 'main');

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const getDDayText = (dateStr) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return { label: 'D-Day', urgent: true, diff: 0 };
  if (diffDays > 0) return { label: `D-${diffDays}`, urgent: diffDays <= 7, diff: diffDays };
  return { label: `D+${Math.abs(diffDays)}`, urgent: false, diff: diffDays };
};

const dedupeCalendars = (list) => {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((cal) => {
    if (!cal || !cal.id || seen.has(cal.id)) return false;
    seen.add(cal.id);
    return true;
  });
};

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function App() {
  // Firebase Auth State
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Sync Status State
  const [syncReady, setSyncReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState('connecting'); // 'connecting' | 'synced' | 'saving' | 'error'
  const isRemoteUpdateRef = useRef(false);

  // D-Day State
  const [dDays, setDDays] = useState(INITIAL_D_DAYS);

  // Sticky Notes State
  const [stickyNotes, setStickyNotes] = useState(INITIAL_STICKY_NOTES);

  // Google Calendars State (deduplicated)
  const [gCalendars, setGCalendars] = useState(() => dedupeCalendars(INITIAL_GCALENDARS));

  // Active Classes (1~15) & Progress State
  const [activeClasses, setActiveClasses] = useState(['1반', '2반']);
  const [selectedClassTab, setSelectedClassTab] = useState('ALL');
  const [progressList, setProgressList] = useState(INITIAL_PROGRESS);
  const [historySearch, setHistorySearch] = useState('');

  // Counseling State (with PIN security)
  const [counselingList, setCounselingList] = useState(INITIAL_COUNSELING);
  const [isLocked, setIsLocked] = useState(true);
  const [pinCode, setPinCode] = useState('1234');
  const [pinInput, setPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [counselingFilter, setCounselingFilter] = useState('전체');
  const [counselingSearch, setCounselingSearch] = useState('');

  // Tasks State
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [newTaskText, setNewTaskText] = useState('');

  // NEIS Live State
  const [neisMonth, setNeisMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [neisEvents, setNeisEvents] = useState(INITIAL_NEIS_FALLBACK);
  const [neisLoading, setNeisLoading] = useState(false);
  const [neisStatus, setNeisStatus] = useState('sample'); // 'live' | 'sample' | 'error'

  // Modal State
  const [modalType, setModalType] = useState(null);
  const [editingItem, setEditingItem] = useState(null);

  // Toast Message (instead of alert)
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // Form States
  const [ddayForm, setDDayForm] = useState({ title: '', date: '', category: '학사' });
  const [stickyForm, setStickyForm] = useState({ title: '', content: '', color: 'yellow', pinned: false });
  const [progressForm, setProgressForm] = useState({
    className: '1반',
    subject: '',
    date: new Date().toISOString().split('T')[0],
    content: ''
  });
  const [counselingForm, setCounselingForm] = useState({
    studentName: '',
    className: '1반',
    category: '학업',
    date: new Date().toISOString().split('T')[0],
    content: ''
  });
  const [gcalForm, setGcalForm] = useState({ id: '', name: '', color: '#6366f1' });

  // ==========================================
  // FIREBASE AUTHENTICATION
  // ==========================================

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (!currentUser) {
        setSyncReady(false);
        setSyncStatus('connecting');
      }
    });
    return () => unsubAuth();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Google 계정으로 로그인되었습니다.', 'success');
    } catch (err) {
      console.error('Google 로그인 실패:', err);
      showToast('Google 로그인에 실패했습니다. 다시 시도해 주세요.', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIsLocked(true);
      showToast('로그아웃되었습니다.', 'info');
    } catch (err) {
      console.error('로그아웃 실패:', err);
    }
  };

  // ==========================================
  // FIREBASE REALTIME SYNC (onSnapshot + setDoc)
  // ==========================================

  // 1) Subscribe to Firestore document when user is authenticated
  useEffect(() => {
    if (!user) return;

    const unsubscribe = onSnapshot(
      DASHBOARD_DOC_REF,
      async (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          isRemoteUpdateRef.current = true;

          if (Array.isArray(data.dDays)) setDDays(data.dDays);
          if (Array.isArray(data.stickyNotes)) setStickyNotes(data.stickyNotes);
          if (Array.isArray(data.gCalendars)) setGCalendars(dedupeCalendars(data.gCalendars));
          if (Array.isArray(data.activeClasses)) setActiveClasses(data.activeClasses);
          if (Array.isArray(data.progressList)) setProgressList(data.progressList);
          if (Array.isArray(data.counselingList)) setCounselingList(data.counselingList);
          if (Array.isArray(data.tasks)) setTasks(data.tasks);
          if (typeof data.pinCode === 'string') setPinCode(data.pinCode);

          setSyncStatus('synced');
          setSyncReady(true);

          setTimeout(() => {
            isRemoteUpdateRef.current = false;
          }, 100);
        } else {
          // 문서가 없으면 최초 1회 초기 데이터 업로드
          try {
            await setDoc(DASHBOARD_DOC_REF, {
              dDays: INITIAL_D_DAYS,
              stickyNotes: INITIAL_STICKY_NOTES,
              gCalendars: dedupeCalendars(INITIAL_GCALENDARS),
              activeClasses: ['1반', '2반'],
              progressList: INITIAL_PROGRESS,
              counselingList: INITIAL_COUNSELING,
              tasks: INITIAL_TASKS,
              pinCode: '1234',
              updatedAt: new Date().toISOString()
            });
            setSyncStatus('synced');
          } catch (err) {
            console.error('초기 데이터 업로드 실패:', err);
            setSyncStatus('error');
          } finally {
            setSyncReady(true);
          }
        }
      },
      (error) => {
        console.error('Firestore 실시간 구독 오류:', error);
        setSyncStatus('error');
        setSyncReady(true);
        showToast('접근 권한이 없거나 클라우드 동기화에 실패했습니다.', 'error');
      }
    );

    return () => unsubscribe();
  }, [user, showToast]);

  // 2) Save local state changes to Firestore
  const saveToFirestore = useCallback(async (patch) => {
    if (!user || !syncReady || isRemoteUpdateRef.current) return;
    setSyncStatus('saving');
    try {
      await setDoc(
        DASHBOARD_DOC_REF,
        {
          ...patch,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
      setSyncStatus('synced');
    } catch (err) {
      console.error('Firestore 저장 실패:', err);
      setSyncStatus('error');
      showToast('클라우드 저장 중 오류가 발생했습니다.', 'error');
    }
  }, [user, syncReady, showToast]);

  useEffect(() => { saveToFirestore({ dDays }); }, [dDays, saveToFirestore]);
  useEffect(() => { saveToFirestore({ stickyNotes }); }, [stickyNotes, saveToFirestore]);
  useEffect(() => { saveToFirestore({ gCalendars }); }, [gCalendars, saveToFirestore]);
  useEffect(() => { saveToFirestore({ activeClasses }); }, [activeClasses, saveToFirestore]);
  useEffect(() => { saveToFirestore({ progressList }); }, [progressList, saveToFirestore]);
  useEffect(() => { saveToFirestore({ counselingList }); }, [counselingList, saveToFirestore]);
  useEffect(() => { saveToFirestore({ tasks }); }, [tasks, saveToFirestore]);
  useEffect(() => { saveToFirestore({ pinCode }); }, [pinCode, saveToFirestore]);

  // Fetch NEIS Open API for 시흥가온중학교 (J10) by selected month
  const fetchNeisSchedule = useCallback(async (targetYm = neisMonth) => {
    setNeisLoading(true);
    try {
      const [year, month] = targetYm.split('-').map(Number);
      const lastDay = new Date(year, month, 0).getDate();
      const fromYmd = `${year}${String(month).padStart(2, '0')}01`;
      const toYmd = `${year}${String(month).padStart(2, '0')}${String(lastDay).padStart(2, '0')}`;

      const schoolRes = await fetch(
        `https://open.neis.go.kr/hub/schoolInfo?Type=json&ATPT_OFCDC_SC_CODE=J10&SCHUL_NM=${encodeURIComponent('시흥가온중학교')}`
      );
      if (!schoolRes.ok) throw new Error('학교 정보 조회 실패');
      const schoolData = await schoolRes.json();
      const row = schoolData?.schoolInfo?.[1]?.row?.[0];
      if (!row?.SD_SCHUL_CODE) throw new Error('학교 코드를 찾을 수 없음');

      const schedRes = await fetch(
        `https://open.neis.go.kr/hub/SchoolSchedule?Type=json&ATPT_OFCDC_SC_CODE=J10&SD_SCHUL_CODE=${row.SD_SCHUL_CODE}&AA_FROM_YMD=${fromYmd}&AA_TO_YMD=${toYmd}`
      );
      if (!schedRes.ok) throw new Error('학사일정 조회 실패');
      const schedData = await schedRes.json();
      const rows = schedData?.SchoolSchedule?.[1]?.row;
      if (rows && rows.length > 0) {
        const mapped = rows.map((r, idx) => {
          const ymd = r.AA_YMD || '';
          const formattedDate = ymd.length === 8 ? `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}` : ymd;
          return {
            id: `neis-live-${idx}-${ymd}`,
            date: formattedDate,
            title: r.EVENT_NM || '학사일정',
            category: r.SBTR_DD_SC_NM === '휴업일' ? '공휴일' : '학사',
            target: r.ONE_GRADE_EVENT_YN === 'Y' ? '1학년' : r.TW_GRADE_EVENT_YN === 'Y' ? '2학년' : r.THREE_GRADE_EVENT_YN === 'Y' ? '3학년' : '전학년'
          };
        });
        setNeisEvents(mapped);
        setNeisStatus('live');
        showToast(`시흥가온중학교 ${year}년 ${month}월 학사일정을 불러왔습니다.`, 'success');
      } else {
        setNeisEvents([]);
        setNeisStatus('sample');
        showToast(`${year}년 ${month}월 등록된 학사일정이 없습니다.`, 'info');
      }
    } catch {
      setNeisEvents(INITIAL_NEIS_FALLBACK);
      setNeisStatus('sample');
    } finally {
      setNeisLoading(false);
    }
  }, [neisMonth, showToast]);

  const handleOpenNeisModal = () => {
    setModalType('neis');
    fetchNeisSchedule(neisMonth);
  };

  // D-Day Handlers
  const handleSaveDDay = (e) => {
    e.preventDefault();
    if (!ddayForm.title.trim() || !ddayForm.date) return;
    setDDays((prev) => [...prev, { id: `d-${Date.now()}`, ...ddayForm }].sort((a, b) => a.date.localeCompare(b.date)));
    setDDayForm({ title: '', date: '', category: '학사' });
    setModalType(null);
    showToast('D-Day 일정이 추가되었습니다.', 'success');
  };

  const handleAddNeisToDDay = (event) => {
    const exists = dDays.some((d) => d.title === event.title && d.date === event.date);
    if (exists) {
      showToast('이미 D-Day 바에 등록된 일정입니다.', 'info');
      return;
    }
    setDDays((prev) =>
      [...prev, { id: `d-neis-${Date.now()}`, title: event.title, date: event.date, category: event.category }]
        .sort((a, b) => a.date.localeCompare(b.date))
    );
    showToast(`"${event.title}" 일정이 D-Day에 추가되었습니다.`, 'success');
  };

  const handleDeleteDDay = (id) => {
    setDDays((prev) => prev.filter((d) => d.id !== id));
  };

  // Sticky Note Handlers
  const openAddSticky = () => {
    setEditingItem(null);
    setStickyForm({ title: '', content: '', color: 'yellow', pinned: false });
    setModalType('sticky');
  };

  const openEditSticky = (note) => {
    setEditingItem(note);
    setStickyForm({ title: note.title || '', content: note.content, color: note.color, pinned: note.pinned });
    setModalType('sticky');
  };

  const handleSaveSticky = (e) => {
    e.preventDefault();
    if (!stickyForm.content.trim()) return;
    if (editingItem) {
      setStickyNotes((prev) =>
        prev.map((n) => (n.id === editingItem.id ? { ...n, ...stickyForm, updatedAt: new Date().toISOString().split('T')[0] } : n))
      );
      showToast('포스트잇이 수정되었습니다.', 'success');
    } else {
      setStickyNotes((prev) => [
        { id: `n-${Date.now()}`, ...stickyForm, updatedAt: new Date().toISOString().split('T')[0] },
        ...prev
      ]);
      showToast('새 포스트잇이 추가되었습니다.', 'success');
    }
    setModalType(null);
  };

  const togglePinSticky = (id) => {
    setStickyNotes((prev) => prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));
  };

  const deleteSticky = (id) => {
    setStickyNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const sortedStickies = useMemo(() => {
    return [...stickyNotes].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  }, [stickyNotes]);

  // Class Management (1~15반)
  const toggleActiveClass = (cls) => {
    setActiveClasses((prev) => {
      if (prev.includes(cls)) {
        const next = prev.filter((c) => c !== cls);
        if (selectedClassTab === cls) setSelectedClassTab('ALL');
        return next;
      }
      return [...prev, cls].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    });
  };

  // Progress Handlers (Date picker + 3-line textarea)
  const openAddProgress = (defaultClass = null) => {
    setEditingItem(null);
    const cls = defaultClass || (selectedClassTab !== 'ALL' ? selectedClassTab : activeClasses[0] || '1반');
    setProgressForm({
      className: cls,
      subject: '',
      date: new Date().toISOString().split('T')[0],
      content: ''
    });
    setModalType('progress');
  };

  const openEditProgress = (item) => {
    setEditingItem(item);
    setProgressForm({
      className: item.className,
      subject: item.subject || '',
      date: new Date().toISOString().split('T')[0],
      content: ''
    });
    setModalType('progress');
  };

  const handleSaveProgress = (e) => {
    e.preventDefault();
    if (!progressForm.className || !progressForm.date || !progressForm.content.trim()) return;

    const newEntry = {
      id: `h-${Date.now()}`,
      date: progressForm.date,
      content: progressForm.content.trim()
    };

    setProgressList((prev) => {
      const targetIdx = editingItem
        ? prev.findIndex((p) => p.id === editingItem.id)
        : prev.findIndex((p) => p.className === progressForm.className && (p.subject || '') === (progressForm.subject || ''));

      if (targetIdx !== -1) {
        const updated = [...prev];
        const target = updated[targetIdx];
        updated[targetIdx] = {
          ...target,
          subject: progressForm.subject.trim(),
          history: [newEntry, ...(target.history || [])].sort((a, b) => b.date.localeCompare(a.date))
        };
        return updated;
      }
      return [
        {
          id: `p-${Date.now()}`,
          className: progressForm.className,
          subject: progressForm.subject.trim(),
          history: [newEntry]
        },
        ...prev
      ];
    });

    if (!activeClasses.includes(progressForm.className)) {
      setActiveClasses((prev) => [...prev, progressForm.className].sort((a, b) => parseInt(a, 10) - parseInt(b, 10)));
    }

    setModalType(null);
    showToast(`${progressForm.className} 수업 이력이 저장되었습니다.`, 'success');
  };

  const handleDeleteProgressHistory = (progressId, historyId) => {
    setProgressList((prev) =>
      prev.map((p) => (p.id === progressId ? { ...p, history: (p.history || []).filter((h) => h.id !== historyId) } : p))
    );
  };

  const handleDeleteProgressCard = (progressId) => {
    setProgressList((prev) => prev.filter((p) => p.id !== progressId));
  };

  const visibleProgress = useMemo(() => {
    return progressList.filter(
      (p) => activeClasses.includes(p.className) && (selectedClassTab === 'ALL' || p.className === selectedClassTab)
    );
  }, [progressList, activeClasses, selectedClassTab]);

  // Counseling Handlers
  const handleUnlock = (e) => {
    e.preventDefault();
    if (pinInput === pinCode) {
      setIsLocked(false);
      setPinInput('');
      if (pinCode === '1234') {
        setNewPinInput('');
        setConfirmPinInput('');
        setModalType('pinChange');
        showToast('보안을 위해 기본 PIN(1234)을 새 번호로 변경해 주세요.', 'info');
      } else {
        setModalType(null);
        showToast('상담 메모 보안 잠금이 해제되었습니다.', 'success');
      }
    } else {
      showToast('PIN 번호가 일치하지 않습니다.', 'error');
    }
  };

  const handleChangePin = (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPinInput)) {
      showToast('새 PIN 번호는 4자리 숫자로 입력해 주세요.', 'error');
      return;
    }
    if (newPinInput === '1234') {
      showToast('기본 번호(1234)가 아닌 다른 번호를 입력해 주세요.', 'error');
      return;
    }
    if (newPinInput !== confirmPinInput) {
      showToast('새 PIN 번호 확인이 일치하지 않습니다.', 'error');
      return;
    }
    setPinCode(newPinInput);
    setNewPinInput('');
    setConfirmPinInput('');
    setModalType(null);
    showToast('새 PIN 번호로 변경되었습니다.', 'success');
  };

  const handleSaveCounseling = (e) => {
    e.preventDefault();
    if (!counselingForm.studentName.trim() || !counselingForm.content.trim()) return;
    if (editingItem) {
      setCounselingList((prev) => prev.map((c) => (c.id === editingItem.id ? { ...c, ...counselingForm } : c)));
      showToast('상담 기록이 수정되었습니다.', 'success');
    } else {
      setCounselingList((prev) => [{ id: `c-${Date.now()}`, ...counselingForm }, ...prev]);
      showToast('상담 기록이 추가되었습니다.', 'success');
    }
    setModalType(null);
  };

  const filteredCounseling = useMemo(() => {
    return counselingList.filter((c) => {
      const matchesCat = counselingFilter === '전체' || c.category === counselingFilter;
      const matchesSearch =
        !counselingSearch.trim() ||
        c.studentName.includes(counselingSearch) ||
        c.content.includes(counselingSearch) ||
        c.className.includes(counselingSearch);
      return matchesCat && matchesSearch;
    });
  }, [counselingList, counselingFilter, counselingSearch]);

  // Export Counseling Records to Excel-compatible CSV (UTF-8 BOM)
  const handleExportCounselingExcel = () => {
    if (filteredCounseling.length === 0) {
      showToast('내보낼 상담 기록이 없습니다.', 'info');
      return;
    }

    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const headers = ['일자', '학급', '학생 이름', '분류', '상담 내용'];
    const rows = filteredCounseling.map((c) => [
      escapeCsv(c.date),
      escapeCsv(c.className),
      escapeCsv(c.studentName),
      escapeCsv(c.category),
      escapeCsv(c.content)
    ]);

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const todayStr = new Date().toISOString().split('T')[0];

    link.href = url;
    link.setAttribute('download', `학생상담기록_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`상담 기록 ${filteredCounseling.length}건을 엑셀 파일로 내보냈습니다.`, 'success');
  };

  // Google Calendar Handlers
  const handleAddGoogleCalendar = (e) => {
    e.preventDefault();
    const trimmedId = gcalForm.id.trim();
    if (!trimmedId || !gcalForm.name.trim()) return;
    if (gCalendars.some((c) => c.id === trimmedId)) {
      showToast('이미 등록된 캘린더 ID입니다.', 'info');
      return;
    }
    setGCalendars((prev) => [...prev, { id: trimmedId, name: gcalForm.name.trim(), color: gcalForm.color, enabled: true }]);
    setGcalForm({ id: '', name: '', color: '#6366f1' });
    showToast('구글 캘린더가 추가되었습니다.', 'success');
  };

  const toggleCalendarEnabled = (id) => {
    setGCalendars((prev) => prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)));
  };

  const deleteCalendar = (id) => {
    setGCalendars((prev) => prev.filter((c) => c.id !== id));
  };

  const googleCalendarEmbedUrl = useMemo(() => {
    const activeCals = gCalendars.filter((c) => c.enabled);
    if (activeCals.length === 0) return '';
    const base = 'https://calendar.google.com/calendar/embed?ctz=Asia%2FSeoul&showTitle=0&showNav=1&showPrint=0&showTabs=0&showCalendars=0&showTz=0';
    const params = activeCals
      .map((c) => `&src=${encodeURIComponent(c.id)}&color=${encodeURIComponent(c.color)}`)
      .join('');
    return `${base}${params}`;
  }, [gCalendars]);

  // Task Handlers
  const handleAddTask = (e) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    setTasks((prev) => [{ id: `t-${Date.now()}`, text: newTaskText.trim(), done: false, priority: '보통' }, ...prev]);
    setNewTaskText('');
  };

  const toggleTask = (id) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  // ==========================================
  // AUTH GATE RENDER
  // ==========================================

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        로그인 상태 확인 중...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-sm w-full text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mx-auto">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400 bg-clip-text text-transparent">
              교사용 라이브 대시보드
            </h1>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              학생 상담 메모 및 수업 기록 보호를 위해<br />
              허용된 Google 계정으로 로그인해 주세요.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm transition-colors shadow-lg"
          >
            Google 계정으로 로그인
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl border text-sm font-medium flex items-center gap-2 transition-all ${
            toast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
              : toast.type === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
              : 'bg-slate-900/95 border-slate-700 text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Academic D-Day Banner */}
      <div className="bg-slate-900/90 border-b border-slate-800 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          {/* Scrollable D-Day Items */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-1 min-w-0">
            <span className="shrink-0 text-xs font-bold text-indigo-400 flex items-center gap-1.5 mr-1">
              <Clock className="w-3.5 h-3.5" /> 학사 주요 일정
            </span>
            {dDays.map((item) => {
              const d = getDDayText(item.date);
              return (
                <div
                  key={item.id}
                  className={`shrink-0 flex items-center gap-2 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                    d.urgent
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                      : 'bg-slate-800/80 border-slate-700 text-slate-200'
                  }`}
                >
                  <span className={`font-bold ${d.urgent ? 'text-rose-400' : 'text-indigo-400'}`}>{d.label}</span>
                  <span className="font-medium">{item.title}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteDDay(item.id)}
                    className="text-slate-400 hover:text-rose-400 ml-0.5"
                    title="삭제"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Fixed Right Buttons (Always Visible) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenNeisModal}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5" />
              NEIS 학사일정 보기
            </button>
            <button
              type="button"
              onClick={() => {
                setDDayForm({ title: '', date: new Date().toISOString().split('T')[0], category: '학사' });
                setModalType('dday');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              일정 추가
            </button>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="max-w-7xl mx-auto px-4 pt-6 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400 bg-clip-text text-transparent">
            교사용 라이브 대시보드
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            시흥가온중학교 수업 진도 · 학생 상담 · 학교 업무용 구글 캘린더 통합 워크스페이스
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
              syncStatus === 'synced'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : syncStatus === 'saving' || syncStatus === 'connecting'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {syncStatus === 'synced'
                ? '실시간 동기화됨'
                : syncStatus === 'saving'
                ? '저장 중...'
                : syncStatus === 'connecting'
                ? '연결 중...'
                : '동기화 오류'}
            </span>
          </div>
          <button
            type="button"
            onClick={openAddSticky}
            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            포스트잇 추가
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition-all"
            title={user.email}
          >
            <LogOut className="w-3.5 h-3.5" />
            로그아웃
          </button>
        </div>
      </header>

      {/* Main Responsive Grid */}
      <main className="max-w-7xl mx-auto px-4 pb-12 space-y-6">
        {/* TOP ROW: 퀵 스티키 노트 & 오늘의 할 일 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 퀵 스티키 노트 (포스트잇) */}
          <section className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400">
                  <StickyNote className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-white">퀵 스티키 노트</h2>
              </div>
              <button
                type="button"
                onClick={openAddSticky}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                포스트잇 추가
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedStickies.map((note) => {
                const style = STICKY_COLORS[note.color] || STICKY_COLORS.yellow;
                return (
                  <div
                    key={note.id}
                    className={`${style.bg} ${style.border} ${style.text} border rounded-xl p-3.5 shadow-md flex flex-col justify-between min-h-[110px]`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1 mb-1.5">
                        <h3 className="font-bold text-xs truncate">
                          {note.pinned && <span className="mr-1">📌</span>}
                          {note.title || '메모'}
                        </h3>
                        <div className="flex items-center gap-1 shrink-0 opacity-70 hover:opacity-100">
                          <button type="button" onClick={() => togglePinSticky(note.id)} title="고정 토글">
                            <Pin className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={() => openEditSticky(note)} title="수정">
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={() => deleteSticky(note.id)} title="삭제">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs whitespace-pre-line leading-relaxed">{note.content}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 업무 / 할 일 관리 */}
          <section className="lg:col-span-5 bg-slate-900/70 border border-slate-800 rounded-2xl p-5 shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
                <CheckSquare className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-white">오늘의 할 일</h2>
            </div>

            <form onSubmit={handleAddTask} className="flex gap-2 mb-3">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="새 업무 입력 후 Enter..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                추가
              </button>
            </form>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(t.id)}
                    className="flex items-center gap-2.5 flex-1 text-left"
                  >
                    <input
                      type="checkbox"
                      checked={t.done}
                      readOnly
                      className="rounded border-slate-700 accent-emerald-500"
                    />
                    <span className={`text-xs ${t.done ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                      {t.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(t.id)}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* BOTTOM ROW: 수업 진도표 · 상담 메모 · 구글 캘린더 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN (7/12) */}
          <div className="lg:col-span-7 space-y-6">
            {/* 수업 진도표 */}
            <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-white">수업 진도표</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalType('classManage')}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1"
                  >
                    <Users className="w-3.5 h-3.5" />
                    반 추가/관리
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddProgress()}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    진도 이력 작성
                  </button>
                </div>
              </div>

              {/* Active Class Tabs */}
              <div className="flex flex-wrap gap-1.5 mb-4">
                <button
                  type="button"
                  onClick={() => setSelectedClassTab('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    selectedClassTab === 'ALL'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  전체 ({activeClasses.length})
                </button>
                {activeClasses.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedClassTab(cls)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      selectedClassTab === cls
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>

              {visibleProgress.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  표시할 수업 진도 이력이 없습니다. 우측 상단 버튼으로 이력을 작성해 주세요.
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleProgress.map((item) => (
                    <div
                      key={item.id}
                      className="bg-slate-950/60 border border-slate-800 rounded-xl p-4"
                    >
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-xs font-bold">
                            {item.className}
                          </span>
                          {item.subject && (
                            <span className="text-xs font-semibold text-slate-300">{item.subject}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditProgress(item)}
                            className="p-1.5 text-slate-400 hover:text-indigo-400"
                            title="이력 추가"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProgressCard(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-400"
                            title="삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2 border-l-2 border-slate-800 pl-3 ml-1">
                        {[...(item.history || [])]
                          .sort((a, b) => a.date.localeCompare(b.date))
                          .slice(0, 5)
                          .map((h) => (
                          <div key={h.id} className="flex items-start justify-between gap-2 group">
                            <div className="text-xs">
                              <span className="font-mono text-indigo-400 font-semibold mr-2">{h.date}</span>
                              <span className="text-slate-300 whitespace-pre-line">{h.content}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteProgressHistory(item.id, h.id)}
                              className="text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                              title="이력 삭제"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {(item.history || []).length > 5 && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setHistorySearch('');
                            setModalType('progressHistory');
                          }}
                          className="mt-3 w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-indigo-300 flex items-center justify-center gap-1 transition-colors"
                        >
                          <Search className="w-3.5 h-3.5" />
                          전체 이력 조회 (총 {(item.history || []).length}건 · 이전 {(item.history || []).length - 5}건 더보기)
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 보안 학생 상담 메모 */}
            <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
                    <Shield className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-white">보안 학생 상담 메모</h2>
                </div>
                <div className="flex items-center gap-2">
                  {!isLocked && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportCounselingExcel}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-1"
                        title="현재 표시된 상담 기록을 엑셀(CSV)로 내보내기"
                      >
                        <Download className="w-3.5 h-3.5" />
                        엑셀 내보내기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPinInput('');
                          setConfirmPinInput('');
                          setModalType('pinChange');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-amber-300"
                      >
                        PIN 변경
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(null);
                          setCounselingForm({
                            studentName: '',
                            className: activeClasses[0] || '1반',
                            category: '학업',
                            date: new Date().toISOString().split('T')[0],
                            content: ''
                          });
                          setModalType('counseling');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        기록 추가
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (isLocked) {
                        setPinInput('');
                        setModalType('pin');
                      } else {
                        setIsLocked(true);
                        showToast('상담 메모가 다시 잠겼습니다.', 'info');
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                      isLocked
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200'
                    }`}
                  >
                    {isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    {isLocked ? '잠금 해제' : '잠그기'}
                  </button>
                </div>
              </div>

              {isLocked ? (
                <div className="py-10 text-center border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                  <Lock className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-400">
                    학생 개인정보 보호를 위해 잠겨 있습니다. 우측 상단 <span className="text-indigo-400 font-semibold">잠금 해제</span> 버튼을 눌러 주세요.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={counselingSearch}
                        onChange={(e) => setCounselingSearch(e.target.value)}
                        placeholder="학생 이름, 학급, 내용 검색..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div className="flex gap-1">
                      {['전체', '학업', '진로', '출결', '생활지도', '특이사항'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCounselingFilter(cat)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                            counselingFilter === cat
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredCounseling.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                      일치하는 상담 기록이 없습니다.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {filteredCounseling.map((c) => (
                        <div
                          key={c.id}
                          className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 flex items-start justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-bold text-white">{c.studentName}</span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">{c.className}</span>
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">{c.category}</span>
                              <span className="font-mono text-slate-500 text-[10px]">{c.date}</span>
                            </div>
                            <p className="text-xs text-slate-300 whitespace-pre-line">{c.content}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(c);
                                setCounselingForm({
                                  studentName: c.studentName,
                                  className: c.className,
                                  category: c.category,
                                  date: c.date,
                                  content: c.content
                                });
                                setModalType('counseling');
                              }}
                              className="p-1 text-slate-400 hover:text-indigo-400"
                              title="수정"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCounselingList((prev) => prev.filter((item) => item.id !== c.id))}
                              className="p-1 text-slate-400 hover:text-rose-400"
                              title="삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN (5/12) */}
          <div className="lg:col-span-5 space-y-6">
            {/* 구글 캘린더 */}
            <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-sky-500/15 text-sky-400">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold text-white">구글 캘린더</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalType('gcal')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
                >
                  캘린더 관리
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {gCalendars.map((cal, idx) => (
                  <button
                    key={`${cal.id}-${idx}`}
                    type="button"
                    onClick={() => toggleCalendarEnabled(cal.id)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                      cal.enabled
                        ? 'bg-slate-800 border-slate-600 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cal.enabled ? cal.color : '#475569' }} />
                    {cal.name}
                  </button>
                ))}
              </div>

              {googleCalendarEmbedUrl ? (
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-white h-80">
                  <iframe
                    title="구글 캘린더"
                    src={googleCalendarEmbedUrl}
                    className="w-full h-full border-0"
                    frameBorder="0"
                  />
                </div>
              ) : (
                <div className="h-40 rounded-xl border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-500">
                  활성화된 캘린더가 없습니다.
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* ==========================================
          MODALS
         ========================================== */}
      {modalType && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            {/* D-Day Modal */}
            {modalType === 'dday' && (
              <form onSubmit={handleSaveDDay} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">학사일정 D-Day 추가</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">일정명</label>
                  <input
                    type="text"
                    required
                    value={ddayForm.title}
                    onChange={(e) => setDDayForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    placeholder="예: 기말고사, 방학식"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">날짜</label>
                  <input
                    type="date"
                    required
                    style={{ colorScheme: 'dark' }}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        // cross-origin iframe 환경에서는 기본 달력 아이콘 동작 사용
                      }
                    }}
                    value={ddayForm.date}
                    onChange={(e) => setDDayForm((f) => ({ ...f, date: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white cursor-pointer"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalType(null)} className="px-4 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
                    취소
                  </button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-xs font-bold text-white">
                    추가
                  </button>
                </div>
              </form>
            )}

            {/* Sticky Note Modal */}
            {modalType === 'sticky' && (
              <form onSubmit={handleSaveSticky} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">{editingItem ? '포스트잇 수정' : '새 포스트잇 추가'}</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">색상</label>
                  <div className="flex gap-2">
                    {Object.entries(STICKY_COLORS).map(([key, val]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStickyForm((f) => ({ ...f, color: key }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border-2 ${val.bg} ${val.text} ${
                          stickyForm.color === key ? 'border-white scale-105' : 'border-transparent opacity-70'
                        }`}
                      >
                        {val.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">제목 (선택)</label>
                  <input
                    type="text"
                    value={stickyForm.title}
                    onChange={(e) => setStickyForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    placeholder="예: 내선번호, 아이디어"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">내용</label>
                  <textarea
                    rows={4}
                    required
                    value={stickyForm.content}
                    onChange={(e) => setStickyForm((f) => ({ ...f, content: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    placeholder="메모 내용을 입력하세요..."
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stickyForm.pinned}
                    onChange={(e) => setStickyForm((f) => ({ ...f, pinned: e.target.checked }))}
                    className="accent-amber-400"
                  />
                  상단에 고정 (📌)
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalType(null)} className="px-4 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
                    취소
                  </button>
                  <button type="submit" className="px-4 py-2 bg-amber-400 hover:bg-amber-300 rounded-xl text-xs font-bold text-amber-950">
                    저장
                  </button>
                </div>
              </form>
            )}

            {/* Class Manage Modal (1~15반) */}
            {modalType === 'classManage' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">반 추가 / 관리 (1~15반)</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-slate-400">선택한 반만 수업 진도표 탭과 목록에 표시됩니다.</p>
                <div className="grid grid-cols-5 gap-2">
                  {ALL_CLASSES_1_TO_15.map((cls) => {
                    const active = activeClasses.includes(cls);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => toggleActiveClass(cls)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-indigo-600 border-indigo-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setModalType(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold"
                  >
                    완료
                  </button>
                </div>
              </div>
            )}

            {/* Progress History Modal */}
            {modalType === 'progress' && (
              <form onSubmit={handleSaveProgress} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">일자별 수업 진도 이력 기록</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">학급 (1~15반)</label>
                    <select
                      value={progressForm.className}
                      onChange={(e) => setProgressForm((f) => ({ ...f, className: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {ALL_CLASSES_1_TO_15.map((cls) => (
                        <option key={cls} value={cls}>{cls}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">과목 (선택)</label>
                    <input
                      type="text"
                      value={progressForm.subject}
                      onChange={(e) => setProgressForm((f) => ({ ...f, subject: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                      placeholder="예: 국어, 수학"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">수업 일자 (달력 선택)</label>
                  <input
                    type="date"
                    required
                    style={{ colorScheme: 'dark' }}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {
                        // cross-origin iframe 환경에서는 기본 달력 아이콘 동작 사용
                      }
                    }}
                    value={progressForm.date}
                    onChange={(e) => setProgressForm((f) => ({ ...f, date: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">수업 이력 내용</label>
                  <textarea
                    rows={3}
                    required
                    value={progressForm.content}
                    onChange={(e) => setProgressForm((f) => ({ ...f, content: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white resize-y"
                    placeholder="오늘 진행한 수업 내용, 페이지, 특이사항 등을 입력하세요..."
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalType(null)} className="px-4 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
                    취소
                  </button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-xs font-bold text-white">
                    저장
                  </button>
                </div>
              </form>
            )}

            {/* Progress Full History Search Modal */}
            {modalType === 'progressHistory' && editingItem && (() => {
              const currentCard = progressList.find((p) => p.id === editingItem.id) || editingItem;
              const allHistory = [...(currentCard.history || [])].sort((a, b) => a.date.localeCompare(b.date));
              const filtered = allHistory.filter((h) => {
                if (!historySearch.trim()) return true;
                const q = historySearch.trim().toLowerCase();
                return h.date.toLowerCase().includes(q) || h.content.toLowerCase().includes(q);
              });
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <span>{currentCard.className}</span>
                      {currentCard.subject && (
                        <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold">
                          {currentCard.subject}
                        </span>
                      )}
                      <span className="text-xs text-slate-400 font-normal">전체 이력 ({allHistory.length}건)</span>
                    </h3>
                    <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="날짜(예: 2026-12) 또는 수업 내용 검색..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {filtered.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                        검색 조건에 맞는 수업 이력이 없습니다.
                      </div>
                    ) : (
                      filtered.map((h) => (
                        <div
                          key={h.id}
                          className="flex items-start justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-3"
                        >
                          <div className="text-xs space-y-1">
                            <div className="font-mono text-indigo-400 font-semibold">{h.date}</div>
                            <div className="text-slate-200 whitespace-pre-line">{h.content}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteProgressHistory(currentCard.id, h.id)}
                            className="text-slate-500 hover:text-rose-400 shrink-0 p-1"
                            title="이력 삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="flex justify-end pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setModalType(null)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold"
                    >
                      닫기
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Counseling Modal */}
            {modalType === 'counseling' && (
              <form onSubmit={handleSaveCounseling} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">{editingItem ? '상담 기록 수정' : '새 상담 기록'}</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">학생 이름</label>
                    <input
                      type="text"
                      required
                      value={counselingForm.studentName}
                      onChange={(e) => setCounselingForm((f) => ({ ...f, studentName: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">학급</label>
                    <select
                      value={counselingForm.className}
                      onChange={(e) => setCounselingForm((f) => ({ ...f, className: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {ALL_CLASSES_1_TO_15.map((cls) => (
                        <option key={cls} value={cls}>{cls}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">분류</label>
                    <select
                      value={counselingForm.category}
                      onChange={(e) => setCounselingForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                    >
                      {['학업', '진로', '출결', '생활지도', '특이사항'].map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">일자</label>
                    <input
                      type="date"
                      required
                      style={{ colorScheme: 'dark' }}
                      onClick={(e) => {
                        try {
                          e.currentTarget.showPicker?.();
                        } catch {
                          // cross-origin iframe 환경에서는 기본 달력 아이콘 동작 사용
                        }
                      }}
                      value={counselingForm.date}
                      onChange={(e) => setCounselingForm((f) => ({ ...f, date: e.target.value }))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white cursor-pointer"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">상담 내용</label>
                  <textarea
                    rows={4}
                    required
                    value={counselingForm.content}
                    onChange={(e) => setCounselingForm((f) => ({ ...f, content: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalType(null)} className="px-4 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
                    취소
                  </button>
                  <button type="submit" className="px-4 py-2 bg-rose-600 hover:bg-rose-500 rounded-xl text-xs font-bold text-white">
                    저장
                  </button>
                </div>
              </form>
            )}

            {/* PIN Unlock Modal */}
            {modalType === 'pin' && (
              <form onSubmit={handleUnlock} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">보안 PIN 입력</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {pinCode === '1234' && (
                  <p className="text-xs text-slate-400">
                    기본 PIN 번호는 <code className="text-amber-300">1234</code> 입니다. 해제 후 새 번호로 변경합니다.
                  </p>
                )}
                <input
                  type="password"
                  maxLength={4}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-center text-xl tracking-[0.5em] text-white"
                  placeholder="••••"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModalType(null)} className="px-4 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
                    취소
                  </button>
                  <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-xs font-bold text-white">
                    해제
                  </button>
                </div>
              </form>
            )}

            {/* PIN Change Modal */}
            {modalType === 'pinChange' && (
              <form onSubmit={handleChangePin} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">새 PIN 번호 설정</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-slate-400">
                  보안을 위해 기본 번호(<code className="text-amber-300">1234</code>)가 아닌 4자리 숫자를 입력해 주세요.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">새 PIN 번호 (4자리 숫자)</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoFocus
                    required
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-center text-lg tracking-[0.5em] text-white"
                    placeholder="••••"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">새 PIN 번호 확인</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={confirmPinInput}
                    onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-center text-lg tracking-[0.5em] text-white"
                    placeholder="••••"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModalType(null)} className="px-4 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300">
                    나중에 하기
                  </button>
                  <button type="submit" className="px-4 py-2 bg-amber-400 hover:bg-amber-300 rounded-xl text-xs font-bold text-amber-950">
                    PIN 변경 저장
                  </button>
                </div>
              </form>
            )}

            {/* Google Calendar Manage Modal */}
            {modalType === 'gcal' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">구글 캘린더 관리</h3>
                  <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-2">
                  {gCalendars.map((cal, idx) => (
                    <div
                      key={`${cal.id}-${idx}`}
                      className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: cal.color }} />
                        <div className="truncate">
                          <div className="font-bold text-white">{cal.name}</div>
                          <div className="text-slate-500 truncate">{cal.id}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCalendar(cal.id)}
                        className="text-slate-400 hover:text-rose-400 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddGoogleCalendar} className="space-y-3 pt-3 border-t border-slate-800">
                  <input
                    type="text"
                    required
                    value={gcalForm.name}
                    onChange={(e) => setGcalForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="캘린더 이름"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    required
                    value={gcalForm.id}
                    onChange={(e) => setGcalForm((f) => ({ ...f, id: e.target.value }))}
                    placeholder="구글 캘린더 ID (예: xxx@group.calendar.google.com)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                  >
                    캘린더 추가
                  </button>
                </form>
              </div>
            )}

            {/* NEIS December Schedule Modal */}
            {modalType === 'neis' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      시흥가온중학교 학사일정
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          neisStatus === 'live'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {neisStatus === 'live' ? 'NEIS Open API 실시간 연동됨' : '기본/안내 목록'}
                      </span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="month"
                      value={neisMonth}
                      style={{ colorScheme: 'dark' }}
                      onChange={(e) => {
                        setNeisMonth(e.target.value);
                        fetchNeisSchedule(e.target.value);
                      }}
                      className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => fetchNeisSchedule(neisMonth)}
                      disabled={neisLoading}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                      title="새로고침"
                    >
                      <RefreshCw className={`w-4 h-4 ${neisLoading ? 'animate-spin' : ''}`} />
                    </button>
                    <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-white p-1">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {neisEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-mono text-emerald-400 font-semibold">{ev.date}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">{ev.category}</span>
                          <span className="text-slate-500 text-[10px]">{ev.target}</span>
                        </div>
                        <div className="font-bold text-slate-100">{ev.title}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddNeisToDDay(ev)}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-300 font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        D-Day
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setModalType(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold"
                  >
                    닫기
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
