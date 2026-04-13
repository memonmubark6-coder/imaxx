import { useState, useEffect, useRef } from "react";

// ─── GLOBAL STYLES ────────────────────────────────────────────────────────────
const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:ital,wght@0,300;0,400;0,500;1,300&display=swap');
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg: #09090f;
      --surface: #111118;
      --surface2: #1a1a24;
      --border: #252535;
      --accent: #7c6af7;
      --accent2: #f7c16a;
      --accent3: #6af7c1;
      --text: #f0eeff;
      --muted: #6a6a8a;
      --danger: #f76a6a;
      --success: #6af7a0;
      --radius: 18px;
      --font-head: 'Syne', sans-serif;
      --font-body: 'DM Sans', sans-serif;
    }
    body { background: var(--bg); color: var(--text); font-family: var(--font-body); min-height: 100vh; }
    ::-webkit-scrollbar { width: 5px; }
    ::-webkit-scrollbar-track { background: var(--bg); }
    ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
    @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes pulse { 0%,100% { box-shadow:0 0 0 0 rgba(124,106,247,.4); } 50% { box-shadow:0 0 0 12px rgba(124,106,247,0); } }
    @keyframes slideIn { from { opacity:0; transform:translateX(30px); } to { opacity:1; transform:translateX(0); } }
    @keyframes ringShake { 0%,100%{transform:rotate(0)} 20%{transform:rotate(-15deg)} 40%{transform:rotate(15deg)} 60%{transform:rotate(-10deg)} 80%{transform:rotate(10deg)} }
    @keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
    input,textarea,select {
      font-family: var(--font-body); background: var(--surface2);
      border: 1.5px solid var(--border); color: var(--text);
      border-radius: 12px; padding: 12px 16px; width: 100%;
      font-size: 14px; outline: none; transition: border .2s;
    }
    input:focus,textarea:focus,select:focus { border-color: var(--accent); }
    input::placeholder { color: var(--muted); }
    button { cursor:pointer; font-family:var(--font-body); font-weight:500; border:none; border-radius:12px; transition:all .2s; }
    button:active { transform:scale(.97); }
  `}</style>
);

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, "0");
const todayStr = () => new Date().toISOString().split("T")[0];
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const CATEGORIES = ["Health","Fitness","Learning","Mindfulness","Work","Social","Creative","Other"];
const CAT_ICONS = { Health:"🩺",Fitness:"💪",Learning:"📚",Mindfulness:"🧘",Work:"💼",Social:"🤝",Creative:"🎨",Other:"✨" };
const CAT_COLORS = { Health:"#6af7c1",Fitness:"#f76a6a",Learning:"#f7c16a",Mindfulness:"#c16af7",Work:"#6ab4f7",Social:"#f76adf",Creative:"#f7a16a",Other:"#7c6af7" };

function computeStreak(dates) {
  if (!dates || dates.length === 0) return 0;
  const unique = [...new Set(dates)].sort().reverse();
  let streak = 0, check = new Date(); check.setHours(0,0,0,0);
  for (let d of unique) {
    const date = new Date(d); date.setHours(0,0,0,0);
    const diff = Math.round((check - date) / 86400000);
    if (diff === streak) { streak++; check = new Date(date); check.setDate(check.getDate()-1); }
    else break;
  }
  return streak;
}

// ─── SHARED STORAGE BACKEND ───────────────────────────────────────────────────
// Uses window.storage shared=true so ALL users are visible to admin
const DB = {
  async getUsers() {
    try {
      const r = await window.storage.get("imaxx:users", true);
      return r ? JSON.parse(r.value) : [];
    } catch { return []; }
  },
  async saveUsers(users) {
    try { await window.storage.set("imaxx:users", JSON.stringify(users), true); } catch {}
  },
  async addUser(user) {
    const users = await DB.getUsers();
    users.push(user);
    await DB.saveUsers(users);
  },
  async findUser(email) {
    const users = await DB.getUsers();
    return users.find(u => u.email === email) || null;
  },
  async getHabits(email) {
    try {
      const r = await window.storage.get(`imaxx:habits:${email}`, false);
      return r ? JSON.parse(r.value) : [];
    } catch { return []; }
  },
  async saveHabits(email, habits) {
    try { await window.storage.set(`imaxx:habits:${email}`, JSON.stringify(habits), false); } catch {}
  }
};

// ─── ALARM ENGINE ─────────────────────────────────────────────────────────────
function useAlarmEngine(habits) {
  const [firing, setFiring] = useState(null);
  useEffect(() => {
    const iv = setInterval(() => {
      const now = new Date();
      const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      habits.forEach(h => {
        if (h.alarmTime === hhmm) {
          const active = h.alarmDays || [0,1,2,3,4,5,6];
          if (active.includes(now.getDay())) {
            setFiring({ habitName: h.name, message: h.alarmMessage || `Time to: ${h.name}!` });
            setTimeout(() => setFiring(null), 9000);
          }
        }
      });
    }, 30000);
    return () => clearInterval(iv);
  }, [habits]);
  return firing;
}

// ─── ALARM TOAST ──────────────────────────────────────────────────────────────
function AlarmToast({ alarm, onDismiss }) {
  if (!alarm) return null;
  return (
    <div style={{
      position:"fixed",top:24,right:24,zIndex:9999,
      background:"linear-gradient(135deg,#1c1c2e,#252535)",
      border:"2px solid var(--accent2)",borderRadius:22,
      padding:"20px 24px",boxShadow:"0 8px 40px rgba(247,193,106,.25)",
      maxWidth:320,animation:"slideIn .4s ease"
    }}>
      <div style={{display:"flex",alignItems:"center",gap:12}}>
        <span style={{fontSize:30,animation:"ringShake .5s ease infinite"}}>🔔</span>
        <div>
          <div style={{fontFamily:"var(--font-head)",fontWeight:700,fontSize:14,color:"var(--accent2)"}}>Habit Reminder!</div>
          <div style={{fontSize:13,color:"var(--text)",marginTop:4}}>{alarm.message}</div>
        </div>
      </div>
      <button onClick={onDismiss} style={{
        marginTop:14,width:"100%",background:"var(--accent2)",
        color:"#111",padding:"9px",borderRadius:10,fontSize:13,fontWeight:700
      }}>Got it ✓</button>
    </div>
  );
}

// ─── SPLASH ───────────────────────────────────────────────────────────────────
function Splash({ onDone }) {
  useEffect(() => { setTimeout(onDone, 2400); }, []);
  return (
    <div style={{
      minHeight:"100vh",display:"flex",flexDirection:"column",
      alignItems:"center",justifyContent:"center",
      background:"radial-gradient(ellipse at 55% 45%, #1a1035 0%, #09090f 70%)"
    }}>
      <div style={{
        fontFamily:"var(--font-head)",fontSize:72,fontWeight:800,letterSpacing:"-2px",
        background:"linear-gradient(135deg,#7c6af7 0%,#f7c16a 50%,#6af7c1 100%)",
        WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",
        animation:"fadeUp .7s ease"
      }}>Imaxx</div>
      <div style={{color:"var(--muted)",fontSize:14,marginTop:8,animation:"fadeUp .7s .15s ease both"}}>
        Build habits. Build yourself.
      </div>
      <div style={{
        marginTop:52,width:34,height:34,
        border:"3px solid var(--accent)",borderTopColor:"transparent",
        borderRadius:"50%",animation:"spin .8s linear infinite"
      }}/>
    </div>
  );
}

// ─── TERMS MODAL ──────────────────────────────────────────────────────────────
function TermsModal({ onAccept }) {
  const [scrolled, setScrolled] = useState(false);
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.85)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:999,padding:20}}>
      <div style={{background:"var(--surface)",border:"1.5px solid var(--border)",borderRadius:24,maxWidth:540,width:"100%",overflow:"hidden"}}>
        <div style={{padding:"24px 28px 0",fontFamily:"var(--font-head)",fontSize:20,fontWeight:700,color:"var(--accent)"}}>
          Terms & Conditions
        </div>
        <div onScroll={e => { if(e.target.scrollTop+e.target.clientHeight >= e.target.scrollHeight-10) setScrolled(true); }}
          style={{height:280,overflowY:"auto",padding:"16px 28px",fontSize:13,lineHeight:1.9,color:"var(--muted)"}}>
          <p><strong style={{color:"var(--text)"}}>1. Data Collection & Admin Access</strong><br/>
          By registering on Imaxx, you agree that your profile information (name, email, age, goal, join date) will be stored in a shared database accessible by the Imaxx administrative team. This data is used solely for app improvement and user management.</p>
          <p style={{marginTop:12}}><strong style={{color:"var(--text)"}}>2. Habit Data Privacy</strong><br/>
          Your personal habit logs, streaks, and progress are stored privately and are only accessible by you. Admin cannot view your individual habit details.</p>
          <p style={{marginTop:12}}><strong style={{color:"var(--text)"}}>3. Reminders & Alarms</strong><br/>
          Imaxx sends in-app reminder notifications based on alarm times you configure. You may disable these at any time within habit settings.</p>
          <p style={{marginTop:12}}><strong style={{color:"var(--text)"}}>4. User Responsibility</strong><br/>
          You are solely responsible for the habits and goals you set. Imaxx is a productivity tool and does not substitute for professional health or medical advice.</p>
          <p style={{marginTop:12}}><strong style={{color:"var(--text)"}}>5. Account Security</strong><br/>
          You are responsible for maintaining the confidentiality of your password. Imaxx is not liable for unauthorized access resulting from your failure to secure your credentials.</p>
          <p style={{marginTop:12}}><strong style={{color:"var(--text)"}}>6. Modifications to Terms</strong><br/>
          Imaxx reserves the right to modify these terms at any time. Continued use after changes constitutes acceptance of the updated terms.</p>
          <p style={{marginTop:16,textAlign:"center",color:"var(--accent3)"}}>↓ Scroll to bottom to accept ↓</p>
        </div>
        <div style={{padding:"16px 28px 24px"}}>
          <button onClick={onAccept} disabled={!scrolled} style={{
            width:"100%",padding:"14px",
            background: scrolled ? "linear-gradient(135deg,var(--accent),#9d8ff5)" : "var(--border)",
            color: scrolled ? "#fff" : "var(--muted)",
            fontWeight:700,fontSize:15,borderRadius:14,transition:"all .3s"
          }}>{scrolled ? "I Accept & Continue →" : "Please read all terms first..."}</button>
        </div>
      </div>
    </div>
  );
}

// ─── AUTH SCREEN ──────────────────────────────────────────────────────────────
function AuthScreen({ onLogin, onAdminLogin }) {
  const [mode, setMode] = useState("login");
  const [showTerms, setShowTerms] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [form, setForm] = useState({ name:"",email:"",password:"",age:"",goal:"",adminPass:"" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  const handleRegister = async () => {
    if (!termsAccepted) { setError("Please accept Terms & Conditions first."); return; }
    if (!form.name||!form.email||!form.password||!form.age||!form.goal) { setError("All fields are required."); return; }
    if (form.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setLoading(true);
    const existing = await DB.findUser(form.email);
    if (existing) { setError("Email already registered."); setLoading(false); return; }
    const user = {
      name: form.name, email: form.email,
      password: btoa(form.password), age: form.age,
      goal: form.goal, joinedAt: new Date().toISOString(),
      termsAccepted: true, device: navigator.userAgent.includes("Mobile") ? "Mobile" : "Desktop"
    };
    await DB.addUser(user);
    setLoading(false);
    onLogin({ name: form.name, email: form.email });
  };

  const handleLogin = async () => {
    if (!form.email||!form.password) { setError("Enter email and password."); return; }
    setLoading(true);
    const user = await DB.findUser(form.email);
    if (!user || user.password !== btoa(form.password)) {
      setError("Invalid email or password."); setLoading(false); return;
    }
    setLoading(false);
    onLogin({ name: user.name, email: user.email });
  };

  const handleAdmin = async () => {
    if (form.adminPass !== "imaxx@admin2024") { setError("Wrong admin password."); return; }
    setLoading(true);
    const users = await DB.getUsers();
    setLoading(false);
    onAdminLogin(users);
  };

  return (
    <div style={{
      minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",
      background:"radial-gradient(ellipse at 30% 60%, #160f30 0%, #09090f 65%)",padding:20
    }}>
      {showTerms && <TermsModal onAccept={()=>{ setTermsAccepted(true); setShowTerms(false); }}/>}
      <div style={{width:"100%",maxWidth:440}}>
        <div style={{textAlign:"center",marginBottom:36,animation:"fadeUp .5s ease"}}>
          <div style={{
            fontFamily:"var(--font-head)",fontSize:52,fontWeight:800,letterSpacing:"-2px",
            background:"linear-gradient(135deg,#7c6af7,#f7c16a)",
            WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"
          }}>Imaxx</div>
          <div style={{color:"var(--muted)",fontSize:13,marginTop:4}}>Your personal habit evolution engine</div>
        </div>

        <div style={{display:"flex",background:"var(--surface)",borderRadius:14,padding:4,marginBottom:22,animation:"fadeUp .5s .1s ease both"}}>
          {["login","register","admin"].map(t=>(
            <button key={t} onClick={()=>{setMode(t);setError("");}} style={{
              flex:1,padding:"10px",fontSize:13,fontWeight:600,borderRadius:11,
              background:mode===t?"var(--accent)":"transparent",
              color:mode===t?"#fff":"var(--muted)"
            }}>{t==="admin"?"🔐 Admin":t.charAt(0).toUpperCase()+t.slice(1)}</button>
          ))}
        </div>

        <div style={{background:"var(--surface)",border:"1.5px solid var(--border)",borderRadius:24,padding:28,animation:"fadeUp .5s .2s ease both"}}>
          {error && (
            <div style={{background:"rgba(247,106,106,.1)",border:"1px solid var(--danger)",borderRadius:10,padding:"10px 14px",fontSize:13,color:"var(--danger)",marginBottom:16}}>
              {error}
            </div>
          )}

          {mode==="login" && <>
            {[{k:"email",label:"Email",type:"email",ph:"you@email.com"},{k:"password",label:"Password",type:"password",ph:"••••••••"}].map(({k,label,type,ph})=>(
              <div key={k} style={{marginBottom:14}}>
                <label style={{fontSize:12,color:"var(--muted)",marginBottom:6,display:"block"}}>{label}</label>
                <input placeholder={ph} value={form[k]} onChange={e=>set(k,e.target.value)} type={type}
                  onKeyDown={e=>e.key==="Enter"&&handleLogin()}/>
              </div>
            ))}
            <button onClick={handleLogin} disabled={loading} style={{
              width:"100%",padding:"14px",fontSize:15,fontWeight:700,
              background:"linear-gradient(135deg,var(--accent),#9d8ff5)",color:"#fff",borderRadius:14
            }}>{loading ? "Signing in..." : "Sign In →"}</button>
            <p style={{textAlign:"center",marginTop:16,fontSize:13,color:"var(--muted)"}}>
              No account? <span onClick={()=>setMode("register")} style={{color:"var(--accent)",cursor:"pointer"}}>Register</span>
            </p>
          </>}

          {mode==="register" && <>
            {[
              {k:"name",label:"Full Name",type:"text",ph:"Your name"},
              {k:"email",label:"Email",type:"email",ph:"you@email.com"},
              {k:"password",label:"Password",type:"password",ph:"Min 6 characters"},
              {k:"age",label:"Age",type:"number",ph:"Your age"},
            ].map(({k,label,type,ph})=>(
              <div key={k} style={{marginBottom:14}}>
                <label style={{fontSize:12,color:"var(--muted)",marginBottom:6,display:"block"}}>{label}</label>
                <input placeholder={ph} value={form[k]} onChange={e=>set(k,e.target.value)} type={type}/>
              </div>
            ))}
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:"var(--muted)",marginBottom:6,display:"block"}}>Primary Goal</label>
              <select value={form.goal} onChange={e=>set("goal",e.target.value)}>
                <option value="">Select your main goal...</option>
                {["Build discipline & consistency","Improve health & fitness","Learn new skills","Reduce stress & anxiety","Boost productivity","General self-improvement"].map(g=><option key={g}>{g}</option>)}
              </select>
            </div>
            <div onClick={()=>setShowTerms(true)} style={{display:"flex",alignItems:"center",gap:10,marginBottom:20,cursor:"pointer"}}>
              <div style={{
                width:20,height:20,borderRadius:6,flexShrink:0,
                border:`2px solid ${termsAccepted?"var(--accent)":"var(--border)"}`,
                background:termsAccepted?"var(--accent)":"transparent",
                display:"flex",alignItems:"center",justifyContent:"center"
              }}>{termsAccepted&&<span style={{color:"#fff",fontSize:11}}>✓</span>}</div>
              <span style={{fontSize:12,color:"var(--muted)"}}>
                I agree to the <span style={{color:"var(--accent)"}}>Terms & Conditions</span>
              </span>
            </div>
            <button onClick={handleRegister} disabled={loading} style={{
              width:"100%",padding:"14px",fontSize:15,fontWeight:700,
              background:"linear-gradient(135deg,var(--accent),#9d8ff5)",color:"#fff",borderRadius:14
            }}>{loading?"Creating account...":"Create Account ✨"}</button>
          </>}

          {mode==="admin" && <>
            <div style={{textAlign:"center",fontSize:44,marginBottom:18}}>🔐</div>
            <div style={{marginBottom:20}}>
              <label style={{fontSize:12,color:"var(--muted)",marginBottom:6,display:"block"}}>Admin Password</label>
              <input placeholder="Enter admin password" value={form.adminPass}
                onChange={e=>set("adminPass",e.target.value)} type="password"
                onKeyDown={e=>e.key==="Enter"&&handleAdmin()}/>
            </div>
            <button onClick={handleAdmin} disabled={loading} style={{
              width:"100%",padding:"14px",fontSize:15,fontWeight:700,
              background:"linear-gradient(135deg,#f7c16a,#f7a16a)",color:"#111",borderRadius:14
            }}>{loading?"Loading...":"Access Dashboard →"}</button>
            <p style={{textAlign:"center",marginTop:12,fontSize:11,color:"var(--muted)"}}>
              Restricted to authorized Imaxx team only
            </p>
          </>}
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN PANEL ──────────────────────────────────────────────────────────────
function AdminPanel({ users, onBack, onRefresh }) {
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const filtered = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{minHeight:"100vh",background:"var(--bg)",padding:24}}>
      <div style={{maxWidth:900,margin:"0 auto"}}>
        {/* Header */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:28,a