'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Bell, Mail, Save } from 'lucide-react'

type Template = { eventKey: string; label: string; inAppEnabled: boolean; emailEnabled: boolean; titleTemplate: string; bodyTemplate: string; emailSubjectTemplate: string; emailBodyTemplate: string; updatedAt: string | null }
type ResponseData = { templates: Template[] }
const fetcher = async (url: string): Promise<ResponseData> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load notification templates.'); return response.json() }

export function AdminNotificationSettings() {
  const { data, error, mutate } = useSWR('/api/admin/settings/notifications', fetcher)
  const [busyKey, setBusyKey] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [drafts, setDrafts] = useState<Record<string, Template>>({})
  const templates = (data?.templates ?? []).map((item) => drafts[item.eventKey] ?? item)

  function update(eventKey: string, patch: Partial<Template>) {
    const current = templates.find((item) => item.eventKey === eventKey)
    if (current) setDrafts((value) => ({ ...value, [eventKey]: { ...current, ...patch } }))
  }

  async function save(template: Template) {
    setBusyKey(template.eventKey); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/settings/notifications', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(template) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save notification settings.')
      await mutate(); setDrafts((value) => { const next = { ...value }; delete next[template.eventKey]; return next }); setMessage(`${template.label} settings saved.`)
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save notification settings.') } finally { setBusyKey('') }
  }

  return <section className="admin-panel notification-settings-panel">
    <div className="admin-panel-heading"><div><h2>Event notifications</h2><p>Choose in-app and email delivery independently, then edit each event&apos;s copy. Templates support {'{{name}}'}, {'{{title}}'}, {'{{plan}}'}, {'{{period}}'}, {'{{amount}}'}, {'{{direction}}'}, and {'{{detail}}'}.</p></div><Bell size={18} /></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(formError || error) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <div className="notification-template-list">{templates.map((template) => <article className="notification-template" key={template.eventKey}>
      <div className="notification-template-heading"><div><h3>{template.label}</h3><code>{template.eventKey}</code></div><button className="admin-primary-button" type="button" disabled={busyKey === template.eventKey} onClick={() => void save(template)}><Save size={15} />{busyKey === template.eventKey ? 'Saving…' : 'Save event'}</button></div>
      <div className="notification-delivery-options"><label className="admin-checkbox"><input type="checkbox" checked={template.inAppEnabled} onChange={(event) => update(template.eventKey, { inAppEnabled: event.target.checked })} /><span><strong><Bell size={14} /> In-app notification</strong><small>Show this event in the member notification inbox.</small></span></label><label className="admin-checkbox"><input type="checkbox" checked={template.emailEnabled} onChange={(event) => update(template.eventKey, { emailEnabled: event.target.checked })} /><span><strong><Mail size={14} /> Email notification</strong><small>Send using the configured project SMTP service.</small></span></label></div>
      <div className="admin-form-grid"><label>In-app title<input value={template.titleTemplate} maxLength={120} onChange={(event) => update(template.eventKey, { titleTemplate: event.target.value })} /></label><label>Email subject<input value={template.emailSubjectTemplate} maxLength={200} onChange={(event) => update(template.eventKey, { emailSubjectTemplate: event.target.value })} /></label></div>
      <label className="notification-template-field">In-app message<textarea rows={3} maxLength={2000} value={template.bodyTemplate} onChange={(event) => update(template.eventKey, { bodyTemplate: event.target.value })} /></label>
      <label className="notification-template-field">Email message<textarea rows={4} maxLength={12000} value={template.emailBodyTemplate} onChange={(event) => update(template.eventKey, { emailBodyTemplate: event.target.value })} /></label>
    </article>)}</div>
  </section>
}
