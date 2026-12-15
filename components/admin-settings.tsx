'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { AdminPlatformSettings } from '@/components/admin-platform-settings'
import { AdminSeoSettings } from '@/components/admin-seo-settings'
import { AdminNotificationSettings } from '@/components/admin-notification-settings'
import { Plus, Trash2, ShieldCheck, HardDrive, FileVideo2 } from 'lucide-react'

type CategoryResponse = { categories: { name: string; createdAt: string }[] }
const fetcher = async (url: string): Promise<CategoryResponse> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load platform settings.')
  return response.json()
}

export function AdminSettings() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/settings/categories', fetcher)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/settings/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not add category.')
      setName(''); await mutate(); setMessage('Category added.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not add category.') } finally { setBusy(false) }
  }

  async function removeCategory(category: string) {
    if (!window.confirm(`Remove the “${category}” category?`)) return
    setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/settings/categories', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: category }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not remove category.')
      await mutate(); setMessage('Category removed.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not remove category.') } finally { setBusy(false) }
  }

  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">CONFIGURATION</span><h1>Settings</h1><p>Manage catalog taxonomy and review platform defaults.</p></div></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel settings-panel"><div className="admin-panel-heading"><div><h2>Video categories</h2><p>Categories appear in the public browse filters and upload form.</p></div><span className="admin-count">{data?.categories.length ?? 0} categories</span></div>
      <form className="category-add-form" onSubmit={addCategory}><label className="sr-only" htmlFor="new-category">New category name</label><input id="new-category" value={name} onChange={(event) => setName(event.target.value)} maxLength={32} placeholder="Add a category" required /><button className="admin-primary-button" disabled={busy}><Plus size={16} />Add category</button></form>
      <div className="category-list">{data?.categories.map((category) => <div className="category-row" key={category.name}><span>{category.name}</span><button className="admin-icon-action danger" type="button" disabled={busy || data.categories.length <= 1} onClick={() => void removeCategory(category.name)} aria-label={`Remove ${category.name}`} title="Remove category"><Trash2 size={16} /></button></div>)}{!isLoading && !data?.categories.length && <p className="admin-loading">No categories configured.</p>}</div>
      <p className="admin-footnote">Categories currently used by videos cannot be removed. Reassign those videos first.</p>
    </section>
    <AdminSeoSettings />
    <AdminPlatformSettings />
    <AdminNotificationSettings />
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Platform defaults</h2><p>Current operational settings for the cursory.click experience.</p></div></div><div className="settings-facts"><article><span className="shortcut-icon"><FileVideo2 size={18} /></span><div><strong>Video uploads</strong><p>MP4 and WebM · 2 MB–50 MB · batch uploads · up to 20 videos per account per day</p></div></article><article><span className="shortcut-icon"><HardDrive size={18} /></span><div><strong>Media storage</strong><p>Private Supabase Storage · subject to the current plan’s storage and bandwidth quotas</p></div></article><article><span className="shortcut-icon"><ShieldCheck size={18} /></span><div><strong>Account access</strong><p>Email and password sign-in · video administration is assigned per account</p></div></article></div></section>
  </div>
}
