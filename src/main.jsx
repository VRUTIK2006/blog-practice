import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

let visitor = localStorage.getItem('visitor');
if (!visitor) localStorage.setItem('visitor', (visitor = crypto.randomUUID()));

async function api(path, { method = 'GET', body } = {}) {
  const token = sessionStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Visitor-Id': visitor, ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
const fail = (e) => alert(e.message);
const fields = (e) => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };

function Media({ b }) {
  const [broken, setBroken] = useState('');
  const yt = b.mediaUrl.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
  if (b.mediaType === 'video')
    return yt ? <iframe src={`https://www.youtube.com/embed/${yt[1]}`} title={b.title} allowFullScreen />
      : <video src={b.mediaUrl} controls />;
  if (b.mediaType === 'url') return <a href={b.mediaUrl} target="_blank" rel="noreferrer">{b.mediaUrl}</a>;
  return broken === b.mediaUrl
    ? <a href={b.mediaUrl} target="_blank" rel="noreferrer">{b.mediaUrl}</a>
    : <img src={b.mediaUrl} alt={b.title} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(b.mediaUrl)} />;
}

function Post({ blog, admin, onEdit, onDelete }) {
  const [b, setB] = useState(blog);
  useEffect(() => setB(blog), [blog]);
  const act = (path, opts) => api(`/blogs/${b._id}${path}`, opts).then(setB).catch(fail);

  const share = async () => {
    const url = `${location.origin}/?post=${b._id}`;
    try {
      if (navigator.share) await navigator.share({ title: b.title, url });
      else { await navigator.clipboard.writeText(url); alert('Link copied'); }
      act('/share', { method: 'POST' });
    } catch { /* share cancelled */ }
  };
  const comment = async (e) => {
    const form = e.target;
    await act('/comments', { method: 'POST', body: fields(e) });
    form.reset();
  };

  return (
    <article>
      <h2>{b.title}</h2>
      <Media b={b} />
      <p>{b.description}</p>
      <div className="row">
        <button aria-pressed={b.liked} onClick={() => act('/like', { method: 'POST' })}>{b.liked ? 'Liked' : 'Like'} {b.likeCount}</button>
        <button onClick={share}>Share {b.shares}</button>
        {admin && <><button onClick={() => onEdit(b)}>Edit</button><button onClick={() => onDelete(b)}>Delete</button></>}
      </div>
      <details>
        <summary>Comments ({b.comments.length})</summary>
        {b.comments.map((c) => (
          <p key={c._id}><strong>{c.name}</strong> {c.text}{' '}
            {admin && <button onClick={() => act(`/comments/${c._id}`, { method: 'DELETE' })}>Remove</button>}</p>
        ))}
        <form onSubmit={comment}>
          <input name="name" placeholder="Your name" maxLength="40" required />
          <input name="text" placeholder="Write a comment" maxLength="500" required />
          <button>Post comment</button>
        </form>
      </details>
    </article>
  );
}

function Editor({ blog, done }) {
  const [busy, setBusy] = useState(false);
  const save = (e) => {
    const body = fields(e);
    setBusy(true);
    api(blog._id ? `/blogs/${blog._id}` : '/blogs', { method: blog._id ? 'PUT' : 'POST', body }).then(done).catch(fail).finally(() => setBusy(false));
  };
  return (
    <form className="panel" onSubmit={save}>
      <input name="title" placeholder="Title" defaultValue={blog.title} required />
      <select name="mediaType" defaultValue={blog.mediaType || 'image'}>
        {['image', 'gif', 'video', 'url'].map((t) => <option key={t}>{t}</option>)}
      </select>
      <input name="mediaUrl" type="url" placeholder="Paste an image, GIF, video or page link" defaultValue={blog.mediaUrl} required />
      <textarea name="description" placeholder="Description" rows="5" defaultValue={blog.description} required />
      <div className="row">
        <button disabled={busy}>{busy ? 'Saving' : 'Save blog'}</button>
        {blog._id && <button type="button" onClick={done}>Cancel</button>}
      </div>
    </form>
  );
}

function App() {
  const isAdminPage = location.pathname === '/admin';
  const single = new URLSearchParams(location.search).get('post');
  const [admin, setAdmin] = useState(false);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState({});
  const [version, setVersion] = useState(0);
  const reload = () => { setEditing({}); setVersion((v) => v + 1); };

  // login is only asked for when the server has REQUIRE_LOGIN=true
  useEffect(() => {
    if (isAdminPage) api('/health').then((h) => setAdmin(!h.login || !!sessionStorage.getItem('token'))).catch(fail);
  }, []);

  useEffect(() => {
    (single ? api(`/blogs/${single}`).then((b) => ({ items: [b], pages: 1 })) : api(`/blogs?page=${page}`))
      .then(setData).catch(fail);
  }, [page, version]);

  const login = (e) => api('/auth/login', { method: 'POST', body: fields(e) })
    .then(({ token }) => { sessionStorage.setItem('token', token); setAdmin(true); }).catch(fail);
  const remove = (b) => confirm(`Delete "${b.title}"?`) && api(`/blogs/${b._id}`, { method: 'DELETE' }).then(reload).catch(fail);

  return (
    <main>
      <header>
        <h1><a href="/">The Blog</a></h1>
        {admin ? <button onClick={() => { sessionStorage.clear(); setAdmin(false); }}>Log out</button> : <a href="/admin">Admin</a>}
      </header>
      {isAdminPage && !admin && (
        <form className="panel" onSubmit={login}>
          <input name="email" type="email" placeholder="Email" required />
          <input name="password" type="password" placeholder="Password" required />
          <button>Log in</button>
        </form>
      )}
      {admin && <Editor key={editing._id || version} blog={editing} done={reload} />}
      {!data && <p>Loading blogs</p>}
      {data && !data.items.length && <p>No blogs yet. Log in as admin to publish the first one.</p>}
      {data?.items.map((b) => <Post key={b._id} blog={b} admin={admin} onDelete={remove}
        onEdit={(x) => { setEditing(x); scrollTo(0, 0); }} />)}
      {data?.pages > 1 && (
        <div className="row">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button>
          <button disabled={page === data.pages} onClick={() => setPage(page + 1)}>Older</button>
        </div>
      )}
    </main>
  );
}

// SPA route for /admin is served by the rewrite in vercel.json
createRoot(document.getElementById('root')).render(<App />);
