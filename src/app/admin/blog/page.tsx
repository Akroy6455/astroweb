'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { deletePost, listAllPosts, type AdminPost } from '@/lib/adminBlog';
import styles from '../admin.module.css';

export default function AdminBlogList() {
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    listAllPosts()
      .then(setPosts)
      .catch((err) => {
        console.error('Failed to load posts:', err);
        setError('Could not load the posts. Try reloading the page.');
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((p) => p.title.toLowerCase().includes(q) || p.slug.includes(q));
  }, [posts, search]);

  const handleDelete = async (post: AdminPost) => {
    const likes = post.likes ? ` and its ${post.likes} like${post.likes === 1 ? '' : 's'}` : '';
    if (!confirm(`Delete "${post.title}"${likes}? This can't be undone.`)) return;
    try {
      await deletePost(post.slug);
      setPosts((prev) => prev.filter((p) => p.slug !== post.slug));
    } catch (err) {
      console.error('Failed to delete post:', err);
      alert('Could not delete the post.');
    }
  };

  const drafts = posts.filter((p) => !p.published).length;

  return (
    <section className={styles.card} aria-labelledby="posts-heading">
      <div className={styles.cardHeader}>
        <h2 id="posts-heading" className={styles.cardTitle}>
          <FileText size={18} aria-hidden="true" /> Blog posts
          {!loading && (
            <span className={`${styles.muted} ${styles.small}`}>
              {posts.length} total{drafts ? `, ${drafts} draft${drafts === 1 ? '' : 's'}` : ''}
            </span>
          )}
        </h2>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            type="search"
            className={styles.search}
            placeholder="Search title or slug"
            aria-label="Search posts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Link href="/admin/blog/new" className={`${styles.btn} ${styles.btnPrimary}`}>
            <Plus size={16} aria-hidden="true" /> New post
          </Link>
        </div>
      </div>

      {error && <p className={`${styles.cardBody} ${styles.messageError}`} role="alert">{error}</p>}

      {loading ? (
        <div className={styles.empty}>Loading posts…</div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Date</th>
                <th>Likes</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.slug}>
                  <td>
                    <Link href={`/admin/blog/edit/${encodeURIComponent(p.slug)}`} style={{ color: 'var(--foreground)', fontWeight: 600, textDecoration: 'none' }}>
                      {p.title}
                    </Link>
                    <div className={`${styles.muted} ${styles.small}`}>/blog/{p.slug}</div>
                  </td>
                  <td>
                    <span className={`${styles.badge} ${p.published ? styles.badgePublished : styles.badgeDraft}`}>
                      {p.published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td>
                    {p.date || '—'}
                    {p.updatedAt && p.updatedAt !== p.date && (
                      <div className={`${styles.muted} ${styles.small}`}>edited {p.updatedAt}</div>
                    )}
                  </td>
                  <td>{p.likes}</td>
                  <td>
                    <div className={styles.rowActions}>
                      <Link href={`/admin/blog/edit/${encodeURIComponent(p.slug)}`} className={styles.iconBtn} aria-label={`Edit ${p.title}`} title="Edit">
                        <Pencil size={16} aria-hidden="true" />
                      </Link>
                      {p.published && (
                        <a href={`/blog/${p.slug}`} target="_blank" rel="noopener noreferrer" className={styles.iconBtn} aria-label={`View ${p.title} on the site`} title="View on site">
                          <ExternalLink size={16} aria-hidden="true" />
                        </a>
                      )}
                      <button type="button" className={`${styles.iconBtn} ${styles.btnDanger}`} onClick={() => handleDelete(p)} aria-label={`Delete ${p.title}`} title="Delete">
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.empty}>
                    {posts.length === 0 ? 'No posts yet. Write the first one with “New post”.' : 'No posts match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
