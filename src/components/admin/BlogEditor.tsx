'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MDXRemote, type MDXRemoteSerializeResult } from 'next-mdx-remote';
import {
  ArrowLeft, Bold, Code, ExternalLink, Heading2, Heading3, Image as ImageIcon, Italic,
  Link as LinkIcon, List, ListOrdered, Quote,
} from 'lucide-react';
import {
  createPost, getPostForEdit, slugify, SLUG_PATTERN, SlugTakenError, today, updatePost, type PostFields,
} from '@/lib/adminBlog';
import styles from '@/app/admin/admin.module.css';

type View = 'write' | 'split' | 'preview';
type Compiled = { source: MDXRemoteSerializeResult | null; error: string };
type Message = { kind: 'ok' | 'error'; text: string } | null;

const EMPTY: PostFields = { title: '', description: '', content: '', date: today(), published: false };

/** Compiles MDX the same way the public post page does, so errors show up here first. */
async function compileMdx(content: string): Promise<Compiled> {
  try {
    const { serialize } = await import('next-mdx-remote/serialize');
    return { source: await serialize(content), error: '' };
  } catch (err) {
    return { source: null, error: err instanceof Error ? err.message : String(err) };
  }
}

type Tool =
  | { label: string; icon: typeof Bold; wrap: [string, string, string] }
  | { label: string; icon: typeof Bold; line: (i: number) => string };

const TOOLS: Tool[] = [
  { label: 'Heading', icon: Heading2, line: () => '## ' },
  { label: 'Subheading', icon: Heading3, line: () => '### ' },
  { label: 'Bold', icon: Bold, wrap: ['**', '**', 'bold text'] },
  { label: 'Italic', icon: Italic, wrap: ['_', '_', 'italic text'] },
  { label: 'Link', icon: LinkIcon, wrap: ['[', '](https://)', 'link text'] },
  { label: 'Image', icon: ImageIcon, wrap: ['![', '](https://)', 'image description'] },
  { label: 'Bulleted list', icon: List, line: () => '- ' },
  { label: 'Numbered list', icon: ListOrdered, line: (i) => `${i + 1}. ` },
  { label: 'Quote', icon: Quote, line: () => '> ' },
  { label: 'Inline code', icon: Code, wrap: ['`', '`', 'code'] },
];

/** Editor for a new post (no slug) or an existing one. Admin pages only. */
export default function BlogEditor({ slug: initialSlug }: { slug?: string }) {
  // Slug of the saved post; null until a new post is first saved.
  const [postSlug, setPostSlug] = useState<string | null>(initialSlug ?? null);
  const isNew = postSlug === null;

  const [loading, setLoading] = useState(!!initialSlug);
  const [notFound, setNotFound] = useState(false);
  const [fields, setFields] = useState<PostFields>(EMPTY);
  const [saved, setSaved] = useState<PostFields>(EMPTY);
  const [likes, setLikes] = useState(0);
  const [slugInput, setSlugInput] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [view, setView] = useState<View>('split');
  const [compiled, setCompiled] = useState<Compiled>({ source: null, error: '' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  // New posts take their slug from the title until the slug is edited by hand.
  const slug = postSlug ?? (slugTouched ? slugInput : slugify(fields.title));
  const slugValid = SLUG_PATTERN.test(slug);
  const dirty = JSON.stringify(fields) !== JSON.stringify(saved) || (isNew && slug !== '');

  useEffect(() => {
    if (!initialSlug) return;
    getPostForEdit(initialSlug)
      .then((post) => {
        if (!post) {
          setNotFound(true);
          return;
        }
        const loaded: PostFields = {
          title: post.title,
          description: post.description,
          content: post.content,
          date: post.date || today(),
          published: post.published,
        };
        setFields(loaded);
        setSaved(loaded);
        setLikes(post.likes);
      })
      .catch((err) => {
        console.error('Failed to load post:', err);
        setMessage({ kind: 'error', text: 'Could not load this post. Try reloading the page.' });
      })
      .finally(() => setLoading(false));
  }, [initialSlug]);

  // Live preview, compiled a moment after typing stops.
  useEffect(() => {
    if (view === 'write') return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await compileMdx(fields.content);
      if (!cancelled) setCompiled(result);
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fields.content, view]);

  // Warn before closing or reloading the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const set = <K extends keyof PostFields>(key: K, value: PostFields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setMessage(null);
  };

  const save = async () => {
    if (saving) return;
    if (!fields.title.trim()) return setMessage({ kind: 'error', text: 'Add a title first.' });
    if (!slugValid) return setMessage({ kind: 'error', text: 'The URL slug can only use lowercase letters, numbers and single hyphens.' });
    if (!fields.content.trim()) return setMessage({ kind: 'error', text: 'The post has no content yet.' });

    setSaving(true);
    setMessage(null);
    try {
      if (fields.published) {
        // A broken post would fail on the public page, so check it first.
        const check = await compileMdx(fields.content);
        if (check.error) {
          setCompiled(check);
          if (view === 'write') setView('split');
          setMessage({ kind: 'error', text: 'Not published: the content has an MDX error (shown in the preview). Fix it, or save as a draft.' });
          return;
        }
      }
      const toSave: PostFields = { ...fields, title: fields.title.trim(), description: fields.description.trim() };
      if (isNew) {
        await createPost(slug, toSave);
        setPostSlug(slug);
        // Keep the editor open on the new post's own address.
        window.history.replaceState(null, '', `/admin/blog/edit/${slug}`);
      } else {
        await updatePost(slug, toSave);
      }
      setFields(toSave);
      setSaved(toSave);
      setMessage({
        kind: 'ok',
        text: toSave.published
          ? 'Published. It shows on the site within about a minute.'
          : 'Draft saved. Drafts are not shown on the site.',
      });
    } catch (err) {
      console.error('Failed to save post:', err);
      setMessage({ kind: 'error', text: err instanceof SlugTakenError ? err.message : 'Could not save the post. Check your connection and try again.' });
    } finally {
      setSaving(false);
    }
  };

  // Ctrl+S / Cmd+S saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const applyTool = (tool: Tool) => {
    const ta = contentRef.current;
    if (!ta) return;
    const { selectionStart: start, selectionEnd: end, value } = ta;
    let next: string;
    let selStart: number;
    let selEnd: number;
    if ('wrap' in tool) {
      const [before, after, placeholder] = tool.wrap;
      const text = value.slice(start, end) || placeholder;
      next = value.slice(0, start) + before + text + after + value.slice(end);
      selStart = start + before.length;
      selEnd = selStart + text.length;
    } else {
      // Prefix every selected line (or the current line).
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const block = value.slice(lineStart, end).split('\n').map((l, i) => tool.line(i) + l).join('\n');
      next = value.slice(0, lineStart) + block + value.slice(end);
      selStart = lineStart;
      selEnd = lineStart + block.length;
    }
    set('content', next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(selStart, selEnd);
    });
  };

  const confirmLeave = (e: React.MouseEvent) => {
    if (dirty && !confirm('Leave without saving your changes?')) e.preventDefault();
  };

  if (loading) return <div className={styles.centered}>Loading post…</div>;
  if (notFound) {
    return (
      <div className={styles.card}>
        <div className={styles.cardBody}>
          <p>There is no post with the slug “{initialSlug}”.</p>
          <p style={{ marginTop: '1rem' }}>
            <Link href="/admin/blog" className={styles.btn}><ArrowLeft size={16} aria-hidden="true" /> Back to posts</Link>
          </p>
        </div>
      </div>
    );
  }

  const words = fields.content.trim() ? fields.content.trim().split(/\s+/).length : 0;
  const minutes = Math.max(1, Math.round(words / 200));
  const descLength = fields.description.trim().length;
  const descHint =
    descLength === 0 ? 'Shown in Google results and link previews. Aim for 70–160 characters.'
      : descLength > 160 ? `${descLength} characters: Google usually cuts it off after about 160.`
        : descLength < 70 ? `${descLength} characters: a little short; 70–160 works best.`
          : `${descLength} characters.`;
  const descWarn = descLength > 160 || (descLength > 0 && descLength < 70);
  const savedPublished = !isNew && saved.published;
  const saveLabel = saving ? 'Saving…' : !fields.published ? 'Save draft' : savedPublished ? 'Update' : 'Publish';

  const editorPane = (
    <textarea
      ref={contentRef}
      id="post-content"
      className={styles.contentInput}
      value={fields.content}
      onChange={(e) => set('content', e.target.value)}
      placeholder={'Write in Markdown (MDX).\n\n## A heading\n\nA paragraph with **bold** text and a [link](https://taranirnay.com).'}
      aria-label="Post content (Markdown)"
      spellCheck
    />
  );

  const previewPane = (
    <div className={styles.preview} aria-label="Preview" role="region">
      {fields.date && <div className={styles.previewDate}>{fields.date}</div>}
      <h1 className={styles.previewTitle}>{fields.title || 'Untitled post'}</h1>
      {fields.description && <p className={styles.previewDescription}>{fields.description}</p>}
      {compiled.error ? (
        <div className={styles.previewError} role="alert">
          <strong>MDX error</strong> (the public page would fail to show this post):{'\n'}{compiled.error}
        </div>
      ) : compiled.source ? (
        <div className={styles.previewBody}>
          <MDXRemote {...compiled.source} />
        </div>
      ) : (
        <p className={styles.muted}>{fields.content.trim() ? 'Rendering preview…' : 'The preview appears here as you write.'}</p>
      )}
    </div>
  );

  return (
    <div>
      <div className={styles.editorTop}>
        <Link href="/admin/blog" className={styles.btn} onClick={confirmLeave}>
          <ArrowLeft size={16} aria-hidden="true" /> All posts
        </Link>
        <h2 className={styles.editorTitle}>{isNew ? 'New post' : 'Edit post'}</h2>
        {savedPublished ? (
          <a href={`/blog/${slug}`} target="_blank" rel="noopener noreferrer" className={styles.btn}>
            View on site <ExternalLink size={16} aria-hidden="true" />
          </a>
        ) : <span />}
      </div>

      <div className={styles.meta}>
        <div className={`${styles.field} ${styles.fieldWide}`}>
          <label className={styles.label} htmlFor="post-title">Title</label>
          <input
            id="post-title"
            className={`${styles.input} ${styles.titleInput}`}
            value={fields.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="e.g. Saturn's transit through Pisces"
            autoFocus={isNew}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="post-slug">URL slug</label>
          <input
            id="post-slug"
            className={styles.input}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlugInput(e.target.value.toLowerCase().replace(/\s+/g, '-'));
            }}
            disabled={!isNew}
            aria-describedby="post-slug-hint"
            aria-invalid={slug !== '' && !slugValid}
          />
          <span id="post-slug-hint" className={`${styles.hint} ${slug !== '' && !slugValid ? styles.hintError : ''}`}>
            {!isNew
              ? `taranirnay.com/blog/${slug} (can't change after the post is created)`
              : slug && !slugValid
                ? 'Use lowercase letters, numbers and single hyphens only.'
                : `taranirnay.com/blog/${slug || '…'}`}
          </span>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="post-date">Publish date</label>
          <input id="post-date" type="date" className={styles.input} value={fields.date} onChange={(e) => set('date', e.target.value)} />
          <span className={styles.hint}>Shown on the post. Posts are listed newest first.</span>
        </div>

        <div className={styles.field}>
          <span className={styles.label} id="post-status-label">Status</span>
          <div className={styles.statusSwitch} role="group" aria-labelledby="post-status-label">
            <button type="button" className={styles.statusOption} aria-pressed={!fields.published} onClick={() => set('published', false)}>Draft</button>
            <button type="button" className={styles.statusOption} aria-pressed={fields.published} onClick={() => set('published', true)}>Published</button>
          </div>
          <span className={styles.hint}>
            {fields.published ? 'Visible on /blog, in search and in the sitemap.' : 'Hidden from the site until published.'}
            {!isNew && likes > 0 ? ` ${likes} like${likes === 1 ? '' : 's'}.` : ''}
          </span>
        </div>

        <div className={`${styles.field} ${styles.fieldWide}`}>
          <label className={styles.label} htmlFor="post-description">Description</label>
          <textarea
            id="post-description"
            className={styles.textarea}
            rows={2}
            value={fields.description}
            onChange={(e) => set('description', e.target.value)}
            aria-describedby="post-description-hint"
          />
          <span id="post-description-hint" className={`${styles.hint} ${descWarn ? styles.hintWarn : ''}`}>{descHint}</span>
        </div>
      </div>

      <div className={styles.contentCard}>
        <div className={styles.contentBar}>
          <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
            {TOOLS.map((tool) => (
              <button
                key={tool.label}
                type="button"
                className={styles.toolBtn}
                onClick={() => applyTool(tool)}
                aria-label={tool.label}
                title={tool.label}
                disabled={view === 'preview'}
              >
                <tool.icon size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className={styles.tabs} role="tablist" aria-label="Editor view">
            {(['write', 'split', 'preview'] as View[]).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} className={styles.tab} onClick={() => setView(v)}>
                {v === 'write' ? 'Write' : v === 'split' ? 'Split' : 'Preview'}
              </button>
            ))}
          </div>
        </div>

        <div className={`${styles.panes} ${view === 'split' ? styles.panesSplit : ''}`}>
          {view !== 'preview' && editorPane}
          {view !== 'write' && previewPane}
        </div>

        <div className={styles.contentFoot}>
          <span>{words} words · about {minutes} min read</span>
          <span>Markdown and MDX. Headings start at ## (the title is the page heading).</span>
        </div>
      </div>

      <div className={styles.actionBar}>
        <span
          className={`${styles.message} ${message?.kind === 'error' ? styles.messageError : message?.kind === 'ok' ? styles.messageOk : styles.muted}`}
          role="status"
          aria-live="polite"
        >
          {message?.text ?? (dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : 'All changes saved')}
        </span>
        <div className={styles.actionButtons}>
          <Link href="/admin/blog" className={styles.btn} onClick={confirmLeave}>Close</Link>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={saving} title="Ctrl+S">
            {saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
