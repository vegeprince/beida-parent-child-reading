import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { BookOpen, Camera, Heart, ImagePlus, Search, ShieldCheck, Users, X } from "lucide-react";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const BUCKET = "family-photos";

function App() {
  const [form, setForm] = useState({ name: "", member_description: "", biggest_gain: "" });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [families, setFamilies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [adminMode, setAdminMode] = useState(window.location.hash === "#admin");
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminError, setAdminError] = useState("");

  useEffect(() => {
    const onHash = () => setAdminMode(window.location.hash === "#admin");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadFamilies();
  }, [adminMode, session]);

  async function loadFamilies() {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    let query = supabase.from("family_introductions").select("*").order("created_at", { ascending: false });
    if (!adminMode || !session) query = query.eq("is_approved", true);
    const { data, error } = await query;
    if (error) {
      console.error(error);
      setFamilies([]);
      setLoading(false);
      return;
    }
    const withPhotos = await Promise.all((data || []).map(async (item) => {
      if (!item.photo_path) return { ...item, photo_url: "" };
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(item.photo_path, 3600);
      return { ...item, photo_url: signed?.signedUrl || "" };
    }));
    setFamilies(withPhotos);
    setLoading(false);
  }

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("請選擇圖片檔案。"); return; }
    if (file.size > 8 * 1024 * 1024) { setMessage("照片大小請勿超過 8MB。"); return; }
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
    setMessage("");
  }

  async function submitForm(event) {
    event.preventDefault();
    if (!supabase) { setMessage("網站尚未設定 Supabase，請先完成部署設定。"); return; }
    if (!form.name.trim() || !form.member_description.trim() || !form.biggest_gain.trim()) {
      setMessage("請填寫所有欄位，並上傳一張照片。");
      return;
    }
    if (!photo) { setMessage("請上傳個人或親子照片。"); return; }
    setSubmitting(true);
    setMessage("");
    const ext = photo.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    const upload = await supabase.storage.from(BUCKET).upload(path, photo, { upsert: false, contentType: photo.type });
    if (upload.error) {
      setMessage(`照片上傳失敗：${upload.error.message}`);
      setSubmitting(false);
      return;
    }
    const { error } = await supabase.from("family_introductions").insert({
      name: form.name.trim(),
      photo_path: path,
      member_description: form.member_description.trim(),
      biggest_gain: form.biggest_gain.trim(),
    });
    if (error) {
      setMessage(`資料送出失敗：${error.message}`);
      setSubmitting(false);
      return;
    }
    setForm({ name: "", member_description: "", biggest_gain: "" });
    setPhoto(null);
    setPreview("");
    setMessage("送出成功！資料將於管理員審核通過後顯示在介紹牆。");
    setSubmitting(false);
  }

  async function signIn(event) {
    event.preventDefault();
    setAdminError("");
    if (!supabase) return setAdminError("尚未設定 Supabase。");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAdminError("登入失敗，請確認管理員帳號及密碼。");
  }

  async function signOut() {
    await supabase?.auth.signOut();
    window.location.hash = "";
  }

  async function approve(id, approved) {
    const { error } = await supabase.from("family_introductions").update({ is_approved: approved }).eq("id", id);
    if (error) alert(`操作失敗：${error.message}`);
    else loadFamilies();
  }

  async function remove(item) {
    if (!window.confirm(`確定刪除「${item.name}」的介紹資料嗎？`)) return;
    const { error } = await supabase.from("family_introductions").delete().eq("id", item.id);
    if (!error && item.photo_path) await supabase.storage.from(BUCKET).remove([item.photo_path]);
    if (error) alert(`刪除失敗：${error.message}`);
    else loadFamilies();
  }

  const shownFamilies = useMemo(() => families.filter((f) =>
    `${f.name} ${f.member_description} ${f.biggest_gain}`.toLowerCase().includes(search.toLowerCase())
  ), [families, search]);

  if (adminMode) {
    return <main className="admin-shell">
      <header className="admin-top"><a href="#" className="brand"><BookOpen /> 北大親子讀經班</a><a href="#">返回網站</a></header>
      <section className="admin-panel">
        <div className="eyebrow"><ShieldCheck size={16}/> ADMIN</div>
        <h1>自我介紹管理後台</h1>
        {!session ? <form className="admin-login" onSubmit={signIn}>
          <p>請使用已建立的管理員帳號登入。</p>
          <label>管理員 Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label>密碼<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
          {adminError && <p className="error">{adminError}</p>}
          <button className="primary" type="submit">登入管理後台</button>
        </form> : <>
          <div className="admin-actions"><span>已登入管理員</span><button className="outline" onClick={signOut}>登出</button></div>
          <p className="muted">待審核資料與已公開資料都會列在下方。</p>
          {loading ? <p>資料載入中…</p> : families.length === 0 ? <p>目前沒有資料。</p> : <div className="admin-list">
            {families.map(item => <article className="admin-row" key={item.id}>
              {item.photo_url && <img src={item.photo_url} alt="" />}
              <div className="admin-copy"><strong>{item.name}</strong><span className={item.is_approved ? "status approved" : "status pending"}>{item.is_approved ? "已公開" : "待審核"}</span><p>{item.member_description}</p><p>{item.biggest_gain}</p></div>
              <div className="admin-buttons">
                {!item.is_approved && <button className="primary small" onClick={() => approve(item.id, true)}>通過</button>}
                {item.is_approved && <button className="outline small" onClick={() => approve(item.id, false)}>取消公開</button>}
                <button className="danger small" onClick={() => remove(item)}>刪除</button>
              </div>
            </article>)}
          </div>}
        </>}
      </section>
    </main>;
  }

  return <div className="site">
    <header className="hero">
      <nav className="nav"><a className="brand" href="#"><span className="brand-icon"><BookOpen size={21}/></span> 北大親子讀經班</a><a className="nav-link" href="#wall">學員介紹牆</a></nav>
      <div className="hero-content">
        <div className="hero-kicker"><span></span> FAMILY · CLASSICS · GROWTH</div>
        <h1>北大親子<br/><em>讀經班</em></h1>
        <p className="hero-subtitle">親子共讀・經典同行・幸福成長</p>
        <p className="hero-desc">在經典中學習智慧，在陪伴中累積幸福。<br/>每個家庭都有一段值得分享的讀經故事。</p>
        <a className="hero-button" href="#join">分享我們的故事 <span>↓</span></a>
      </div>
      <div className="hero-stamp">以經典<br/>潤生命</div>
      <div className="hero-bottom"><span>READ TOGETHER, GROW TOGETHER</span><span>01 / COMMUNITY</span></div>
    </header>

    <main>
      <section className="intro-strip">
        <div className="intro-icon"><Heart size={23}/></div>
        <div><h2>因為讀經，讓我們相遇</h2><p>一張照片、一段介紹、一份收穫，讓班上的每個家庭更加認識彼此。</p></div>
      </section>

      <section className="join-section" id="join">
        <div className="section-heading"><div><div className="eyebrow">01 — INTRODUCE YOUR FAMILY</div><h2>認識我們這一家</h2></div><p>留下家庭的讀經足跡，<br/>讓美好的回憶在這裡相遇。</p></div>
        <form className="intro-form" onSubmit={submitForm}>
          <div className="form-grid">
            <label className="field full"><span className="field-number">01</span><span className="field-title">姓名 <b>*</b></span><input name="name" value={form.name} onChange={updateField} placeholder="請填寫姓名，可填親子姓名" maxLength="80" /></label>
            <div className="field full"><span className="field-number">02</span><span className="field-title">個人照片 <b>*</b></span>
              <label className={`upload-box ${preview ? "has-photo" : ""}`}>
                {preview ? <><img src={preview} alt="照片預覽"/><span className="replace-photo"><Camera size={16}/> 更換照片</span></> : <><span className="upload-icon"><ImagePlus size={27}/></span><strong>點擊上傳親子合照或個人照片</strong><small>JPG、PNG，檔案上限 8MB</small></>}
                <input type="file" accept="image/*" onChange={choosePhoto} />
              </label>
            </div>
            <label className="field full"><span className="field-number">03</span><span className="field-title">照片成員背景描述 <b>*</b></span><textarea name="member_description" value={form.member_description} onChange={updateField} placeholder="例如：爸爸、媽媽與兩位孩子，一起參加親子讀經班……" rows="3" maxLength="500"/></label>
            <label className="field full"><span className="field-number">04</span><span className="field-title">參與讀經班最大的收穫 <b>*</b></span><textarea name="biggest_gain" value={form.biggest_gain} onChange={updateField} placeholder="分享參與讀經班後，家庭、親子關係或個人成長上最大的收穫……" rows="4" maxLength="1000"/></label>
          </div>
          {message && <div className={message.includes("成功") ? "notice success" : "notice"}>{message}</div>}
          <div className="form-footer"><p>送出後將由管理員審核，通過後才會公開顯示。<br/>請確認已取得照片中所有成員（未成年子女由法定代理人代為同意）的分享同意。</p><button className="primary submit" type="submit" disabled={submitting}>{submitting ? "送出中…" : "送出自我介紹"} <span>↗</span></button></div>
        </form>
      </section>

      <section className="wall-section" id="wall">
        <div className="section-heading"><div><div className="eyebrow">02 — OUR FAMILY WALL</div><h2>親子讀經・幸福分享</h2></div><div className="wall-count"><Users size={18}/><span>{families.length} 個家庭</span></div></div>
        <div className="wall-tools"><p>看看每個家庭在經典旅程中的點滴收穫。</p><label className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜尋姓名或分享內容"/></label></div>
        {!supabase && <div className="setup-hint">網站版型已就緒。完成 Supabase 設定後，即可接收投稿並顯示通過審核的家庭介紹。</div>}
        {loading ? <div className="empty-state">介紹資料載入中…</div> : shownFamilies.length === 0 ? <div className="empty-state"><BookOpen size={30}/><strong>第一個分享故事，等你來寫</strong><span>目前尚無公開介紹，歡迎成為第一個分享的家庭。</span></div> :
          <div className="family-grid">{shownFamilies.map(item => <article className="family-card" key={item.id}>
            <div className="family-photo">{item.photo_url ? <img src={item.photo_url} alt={`${item.name}的家庭照片`}/> : <div className="photo-placeholder"><Camera/></div>}<span className="photo-label">OUR FAMILY STORY</span></div>
            <div className="family-info"><h3>{item.name}</h3><div className="card-label">照片成員背景</div><p>{item.member_description}</p><div className="card-label gain-label">讀經班最大的收穫</div><blockquote>{item.biggest_gain}</blockquote></div>
          </article>)}</div>}
      </section>
    </main>
    <footer><div className="footer-mark"><BookOpen size={20}/></div><strong>北大親子讀經班</strong><p>親子共讀・經典同行・幸福成長</p><span>© {new Date().getFullYear()} 北大親子讀經班</span><a href="#admin">管理員入口</a></footer>
  </div>;
}

export default App;
