import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Calendar,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import {
  conferencesApi,
  type ConferenceDto,
  type DeadlineDto,
  type DeadlineTypeValue,
  type TopicDto,
  type TopicStatusValue,
} from '../api/conferencesApi'
import { documentsApi } from '../api/documentsApi'
import { papersApi } from '../api/papersApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getConferenceStatusMeta } from '../utils/statusMeta'
import { getApiErrorMessage } from '../types/apiResponse'

const DEADLINE_TYPE_LABELS: Record<DeadlineTypeValue, string> = {
  1: 'Nộp tóm tắt (Abstract)',
  2: 'Nộp toàn văn (Full Paper)',
  3: 'Hạn phản biện',
  4: 'Bản in cuối (Camera-Ready)',
  5: 'Thông báo kết quả',
  6: 'Hạn đăng ký tham dự',
  7: 'Khác',
}

function toDateTimeLocalInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const ConferenceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [conference, setConference] = useState<ConferenceDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'topics' | 'deadlines' | 'criteria'>(
    'overview',
  )

  const [topicName, setTopicName] = useState('')
  const [topicDesc, setTopicDesc] = useState('')
  const [savingTopic, setSavingTopic] = useState(false)

  const [deadlineName, setDeadlineName] = useState('')
  const [deadlineType, setDeadlineType] = useState<DeadlineTypeValue>(2)
  const [deadlineDueDate, setDeadlineDueDate] = useState('')
  const [deadlineDesc, setDeadlineDesc] = useState('')
  const [savingDeadline, setSavingDeadline] = useState(false)

  const [editingTopic, setEditingTopic] = useState<TopicDto | null>(null)
  const [editTopicName, setEditTopicName] = useState('')
  const [editTopicDesc, setEditTopicDesc] = useState('')
  const [editTopicStatus, setEditTopicStatus] = useState<TopicStatusValue>(1)
  const [updatingTopic, setUpdatingTopic] = useState(false)

  const [editingDeadline, setEditingDeadline] = useState<DeadlineDto | null>(null)
  const [editDeadlineType, setEditDeadlineType] = useState<DeadlineTypeValue>(2)
  const [editDeadlineName, setEditDeadlineName] = useState('')
  const [editDeadlineDueDate, setEditDeadlineDueDate] = useState('')
  const [editDeadlineDesc, setEditDeadlineDesc] = useState('')
  const [updatingDeadline, setUpdatingDeadline] = useState(false)

  const [criteriaText, setCriteriaText] = useState('')
  const [savingCriteria, setSavingCriteria] = useState(false)

  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [paperTitle, setPaperTitle] = useState('')
  const [paperAbstract, setPaperAbstract] = useState('')
  const [paperKeywords, setPaperKeywords] = useState('')
  const [paperTopicId, setPaperTopicId] = useState('')
  const [paperFile, setPaperFile] = useState<File | null>(null)
  const [submittingPaper, setSubmittingPaper] = useState(false)

  const [confirmState, setConfirmState] = useState<{
    title: string
    message: string
    action: () => Promise<void>
  } | null>(null)
  const [runningConfirm, setRunningConfirm] = useState(false)

  const loadConference = useCallback(async () => {
    if (!id) return
    try {
      const data = await conferencesApi.getById(id)
      setConference(data)
      setCriteriaText(data.reviewCriteria ?? '')
      setLoadError(null)
    } catch (err) {
      const msg = getApiErrorMessage(err)
      setLoadError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [id, toast])

  const handleRetry = () => {
    setLoading(true)
    setLoadError(null)
    void loadConference()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadConference()
    })
    return () => {
      active = false
    }
  }, [loadConference])

  if (loading || loadError || !conference) {
    return (
      <div className="page-container">
        <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
          {loading ? (
            <p style={{ color: '#64748b' }}>Đang tải thông tin hội thảo...</p>
          ) : loadError ? (
            <ErrorStateBlock message={loadError} onRetry={handleRetry} />
          ) : (
            <p style={{ color: '#64748b' }}>Không tìm thấy hội thảo.</p>
          )}
        </div>
      </div>
    )
  }

  const userRoles = user?.roles ?? []
  const canManage =
    userRoles.includes('Administrator') ||
    (userRoles.includes('Organizer') && conference.createdBy === user?.id)

  const statusMeta = getConferenceStatusMeta(conference.status)

  const handleTransition = async (
    action:
      | 'publish'
      | 'close-submission'
      | 'reopen-submission'
      | 'start-review'
      | 'complete'
      | 'archive',
  ) => {
    try {
      const updated = await conferencesApi.transition(conference.id, action)
      setConference(updated)
      toast.success('Đã chuyển trạng thái hội thảo thành công.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topicName.trim()) return
    setSavingTopic(true)
    try {
      await conferencesApi.createTopic(conference.id, {
        name: topicName.trim(),
        description: topicDesc.trim() || undefined,
      })
      toast.success('Đã thêm chủ đề mới.')
      setTopicName('')
      setTopicDesc('')
      await loadConference()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingTopic(false)
    }
  }

  const handleAddDeadline = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!deadlineName.trim() || !deadlineDueDate) return
    setSavingDeadline(true)
    try {
      await conferencesApi.createDeadline(conference.id, {
        type: deadlineType,
        name: deadlineName.trim(),
        dueDate: new Date(deadlineDueDate).toISOString(),
        description: deadlineDesc.trim() || undefined,
      })
      toast.success('Đã thêm mốc thời hạn mới.')
      setDeadlineName('')
      setDeadlineDueDate('')
      setDeadlineDesc('')
      await loadConference()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingDeadline(false)
    }
  }

  const handleOpenEditTopic = (topic: TopicDto) => {
    setEditingTopic(topic)
    setEditTopicName(topic.name)
    setEditTopicDesc(topic.description ?? '')
    setEditTopicStatus(topic.status)
  }

  const handleUpdateTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTopic || !editTopicName.trim()) return
    setUpdatingTopic(true)
    try {
      await conferencesApi.updateTopic(conference.id, editingTopic.id, {
        name: editTopicName.trim(),
        description: editTopicDesc.trim() || undefined,
        status: editTopicStatus,
      })
      toast.success('Đã cập nhật chủ đề thành công.')
      setEditingTopic(null)
      await loadConference()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setUpdatingTopic(false)
    }
  }

  const handleOpenEditDeadline = (deadline: DeadlineDto) => {
    setEditingDeadline(deadline)
    setEditDeadlineType(deadline.type)
    setEditDeadlineName(deadline.name)
    setEditDeadlineDueDate(toDateTimeLocalInput(deadline.dueDate))
    setEditDeadlineDesc(deadline.description ?? '')
  }

  const handleUpdateDeadline = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingDeadline || !editDeadlineName.trim() || !editDeadlineDueDate) return
    setUpdatingDeadline(true)
    try {
      await conferencesApi.updateDeadline(conference.id, editingDeadline.id, {
        type: editDeadlineType,
        name: editDeadlineName.trim(),
        dueDate: new Date(editDeadlineDueDate).toISOString(),
        description: editDeadlineDesc.trim() || undefined,
      })
      toast.success('Đã cập nhật mốc thời hạn thành công.')
      setEditingDeadline(null)
      await loadConference()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setUpdatingDeadline(false)
    }
  }

  const handleSaveCriteria = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingCriteria(true)
    try {
      const updated = await conferencesApi.updateReviewCriteria(conference.id, criteriaText)
      setConference(updated)
      toast.success('Đã lưu tiêu chí phản biện.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingCriteria(false)
    }
  }

  const handleSubmitPaper = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingPaper(true)
    try {
      let documentId: string | null = null
      let fileName: string | null = null
      let fileSize: number | null = null

      if (paperFile) {
        const stored = await documentsApi.uploadPdf(paperFile)
        documentId = stored.id
        fileName = stored.originalFileName
        fileSize = stored.length
      }

      const created = await papersApi.submit({
        conferenceId: conference.id,
        title: paperTitle.trim(),
        abstract: paperAbstract.trim(),
        keywords: paperKeywords.trim() || null,
        primaryTopicId: paperTopicId.trim() || null,
        documentId,
        fileName,
        fileSize,
      })
      toast.success(`Đã nộp bài báo ${created.code} thành công.`)
      setShowSubmitModal(false)
      navigate(`/submissions/${created.id}`)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSubmittingPaper(false)
    }
  }

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <Link to="/conferences" className="btn btn-secondary btn-sm" style={{ marginBottom: '10px' }}>
            ← Quay lại Danh sách Hội thảo
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="view-title-main">{conference.title}</h1>
            <span className="badge badge-blue font-mono-code">{conference.acronym}</span>
            <span className={`badge ${statusMeta.badgeClass}`}>{statusMeta.label}</span>
          </div>
          <p className="view-sub-text">{conference.description}</p>
        </div>

        <div className="view-header-actions">
          {conference.status === 2 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowSubmitModal(true)}
            >
              <Send size={15} />
              <span>Nộp bài báo</span>
            </button>
          )}
          {canManage && conference.status === 1 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleTransition('publish')}
            >
              <CheckCircle2 size={15} />
              <span>Xuất bản nhận bài</span>
            </button>
          )}
          {canManage && conference.status === 2 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleTransition('close-submission')}
            >
              Đóng nhận bài
            </button>
          )}
          {canManage && conference.status === 3 && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleTransition('reopen-submission')}
              >
                Mở lại nhận bài
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleTransition('start-review')}
              >
                Bắt đầu phản biện
              </button>
            </>
          )}
          {canManage && conference.status === 4 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleTransition('complete')}
            >
              Hoàn tất hội thảo
            </button>
          )}
          {canManage && conference.status === 5 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleTransition('archive')}
            >
              Lưu trữ
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            ['overview', 'Thông tin chung'],
            ['topics', `Chủ đề (${conference.topics.length})`],
            ['deadlines', `Mốc thời hạn (${conference.deadlines.length})`],
            ['criteria', 'Tiêu chí phản biện'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn btn-sm ${activeTab === key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="card space-y-4">
          <div className="settings-form-grid">
            <div>
              <span className="text-xs text-slate-500">Thời gian diễn ra</span>
              <div className="font-semibold text-sm text-slate-900 mt-1 flex items-center gap-1.5">
                <Calendar size={14} color="var(--primary)" />
                <span>
                  {new Date(conference.startDate).toLocaleString('vi-VN')} –{' '}
                  {new Date(conference.endDate).toLocaleString('vi-VN')}
                </span>
              </div>
            </div>
            <div>
              <span className="text-xs text-slate-500">Địa điểm</span>
              <div className="font-semibold text-sm text-slate-900 mt-1 flex items-center gap-1.5">
                <MapPin size={14} color="var(--primary)" />
                <span>{conference.location || 'Chưa cập nhật'}</span>
              </div>
            </div>
            <div>
              <span className="text-xs text-slate-500">Chủ đề (Theme)</span>
              <div className="text-sm text-slate-800 mt-1">
                {conference.theme || 'Chưa cập nhật'}
              </div>
            </div>
            <div>
              <span className="text-xs text-slate-500">Ngày khởi tạo</span>
              <div className="text-sm text-slate-800 mt-1 tabular-nums">
                {new Date(conference.createdAt).toLocaleString('vi-VN')}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'topics' && (
        <div className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Danh sách Chủ đề chuyên môn</h2>
          </div>

          {canManage && (
            <form onSubmit={handleAddTopic} className="flex flex-wrap gap-3 items-end">
              <div style={{ flex: '1 1 220px' }}>
                <label className="auth-form-label">Tên chủ đề *</label>
                <input
                  type="text"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="VD: Machine Learning & LLMs"
                />
              </div>
              <div style={{ flex: '1 1 260px' }}>
                <label className="auth-form-label">Mô tả</label>
                <input
                  type="text"
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={topicDesc}
                  onChange={(e) => setTopicDesc(e.target.value)}
                />
              </div>
              <button type="submit" disabled={savingTopic} className="btn btn-primary">
                <Plus size={15} />
                <span>{savingTopic ? 'Đang thêm...' : 'Thêm chủ đề'}</span>
              </button>
            </form>
          )}

          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>TÊN CHỦ ĐỀ</th>
                  <th>MÔ TẢ</th>
                  <th>TRẠNG THÁI</th>
                  {canManage && <th>HÀNH ĐỘNG</th>}
                </tr>
              </thead>
              <tbody>
                {conference.topics.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 4 : 3} style={{ textAlign: 'center', color: '#64748b' }}>
                      Chưa có chủ đề nào.
                    </td>
                  </tr>
                ) : (
                  conference.topics.map((topic) => (
                    <tr key={topic.id}>
                      <td style={{ fontWeight: 600 }}>{topic.name}</td>
                      <td className="text-slate-600">{topic.description || '—'}</td>
                      <td>
                        <span className={`badge ${topic.status === 1 ? 'badge-green' : 'badge-gray'}`}>
                          {topic.status === 1 ? 'Đang hoạt động' : 'Tạm ngưng'}
                        </span>
                      </td>
                      {canManage && (
                        <td>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              title="Chỉnh sửa chủ đề"
                              onClick={() => handleOpenEditTopic(topic)}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={async () => {
                                try {
                                  await conferencesApi.toggleTopicStatus(
                                    conference.id,
                                    topic.id,
                                    topic.status !== 1,
                                  )
                                  toast.success('Đã cập nhật trạng thái chủ đề.')
                                  await loadConference()
                                } catch (err) {
                                  toast.error(getApiErrorMessage(err))
                                }
                              }}
                            >
                              {topic.status === 1 ? 'Tạm ngưng' : 'Kích hoạt'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ color: '#DC2626' }}
                              title="Xóa chủ đề"
                              onClick={() =>
                                setConfirmState({
                                  title: 'Xóa chủ đề',
                                  message: `Xác nhận xóa chủ đề "${topic.name}"?`,
                                  action: async () => {
                                    await conferencesApi.deleteTopic(conference.id, topic.id)
                                    toast.success('Đã xóa chủ đề.')
                                    await loadConference()
                                  },
                                })
                              }
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'deadlines' && (
        <div className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Các Mốc thời hạn (Deadlines)</h2>
          </div>

          {canManage && (
            <form onSubmit={handleAddDeadline} className="settings-form-grid">
              <div>
                <label className="auth-form-label">Loại mốc hạn *</label>
                <select
                  className="enterprise-select w-full p-2.5 mt-1"
                  value={deadlineType}
                  onChange={(e) => setDeadlineType(Number(e.target.value) as DeadlineTypeValue)}
                >
                  {Object.entries(DEADLINE_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="auth-form-label">Tên mốc thời hạn *</label>
                <input
                  type="text"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={deadlineName}
                  onChange={(e) => setDeadlineName(e.target.value)}
                />
              </div>
              <div>
                <label className="auth-form-label">Hạn chót *</label>
                <input
                  type="datetime-local"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={deadlineDueDate}
                  onChange={(e) => setDeadlineDueDate(e.target.value)}
                />
              </div>
              <div>
                <label className="auth-form-label">Ghi chú</label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="text"
                    className="enterprise-input flex-1 p-2.5"
                    value={deadlineDesc}
                    onChange={(e) => setDeadlineDesc(e.target.value)}
                  />
                  <button type="submit" disabled={savingDeadline} className="btn btn-primary">
                    <Plus size={15} />
                    <span>Thêm</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>LOẠI</th>
                  <th>TÊN MỐC THỜI HẠN</th>
                  <th>THỜI HẠN</th>
                  <th>MÔ TẢ</th>
                  {canManage && <th>HÀNH ĐỘNG</th>}
                </tr>
              </thead>
              <tbody>
                {conference.deadlines.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 5 : 4} style={{ textAlign: 'center', color: '#64748b' }}>
                      Chưa thiết lập mốc thời hạn nào.
                    </td>
                  </tr>
                ) : (
                  conference.deadlines.map((dl) => (
                    <tr key={dl.id}>
                      <td>
                        <span className="badge badge-blue">
                          {DEADLINE_TYPE_LABELS[dl.type] ?? 'Khác'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{dl.name}</td>
                      <td className="tabular-nums text-xs">
                        {new Date(dl.dueDate).toLocaleString('vi-VN')}
                      </td>
                      <td className="text-slate-600">{dl.description || '—'}</td>
                      {canManage && (
                        <td>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              title="Chỉnh sửa mốc thời hạn"
                              onClick={() => handleOpenEditDeadline(dl)}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ color: '#DC2626' }}
                              title="Xóa mốc thời hạn"
                              onClick={() =>
                                setConfirmState({
                                  title: 'Xóa mốc thời hạn',
                                  message: `Xác nhận xóa mốc "${dl.name}"?`,
                                  action: async () => {
                                    await conferencesApi.deleteDeadline(conference.id, dl.id)
                                    toast.success('Đã xóa mốc thời hạn.')
                                    await loadConference()
                                  },
                                })
                              }
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'criteria' && (
        <form onSubmit={handleSaveCriteria} className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Tiêu chí phản biện hội thảo</h2>
          </div>
          <textarea
            rows={6}
            readOnly={!canManage}
            className="enterprise-input w-full p-3"
            value={criteriaText}
            onChange={(e) => setCriteriaText(e.target.value)}
            placeholder="Chưa có tiêu chí phản biện được thiết lập."
          />
          {canManage && (
            <div className="flex justify-end">
              <button type="submit" disabled={savingCriteria} className="btn btn-primary">
                <Save size={15} />
                <span>{savingCriteria ? 'Đang lưu...' : 'Lưu tiêu chí phản biện'}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {showSubmitModal && (
        <div className="ui-dialog-overlay" onClick={() => !submittingPaper && setShowSubmitModal(false)}>
          <div
            className="ui-dialog-panel"
            style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Nộp bài báo vào {conference.acronym}</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setShowSubmitModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitPaper} className="space-y-4">
              <div>
                <label className="auth-form-label">Tiêu đề bài báo *</label>
                <input
                  type="text"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={paperTitle}
                  onChange={(e) => setPaperTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Chủ đề chính</label>
                <select
                  className="enterprise-select w-full p-2.5 mt-1"
                  value={paperTopicId}
                  onChange={(e) => setPaperTopicId(e.target.value)}
                >
                  <option value="">-- Chọn chủ đề --</option>
                  {conference.topics
                    .filter((t) => t.status === 1)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="auth-form-label">Tóm tắt (Abstract) *</label>
                <textarea
                  required
                  rows={4}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={paperAbstract}
                  onChange={(e) => setPaperAbstract(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Từ khóa</label>
                <input
                  type="text"
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={paperKeywords}
                  onChange={(e) => setPaperKeywords(e.target.value)}
                  placeholder="AI, Machine Learning, ..."
                />
              </div>

              <div>
                <label className="auth-form-label">Tệp bản thảo PDF (tùy chọn)</label>
                <label className="btn btn-secondary w-full mt-1" style={{ cursor: 'pointer' }}>
                  <UploadCloud size={15} />
                  <span>{paperFile ? paperFile.name : 'Chọn tệp PDF bản thảo'}</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    hidden
                    onChange={(e) => setPaperFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submittingPaper}
                  onClick={() => setShowSubmitModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submittingPaper}>
                  {submittingPaper ? 'Đang nộp bài...' : 'Nộp bài báo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingTopic && (
        <div
          className="ui-dialog-overlay"
          onClick={() => !updatingTopic && setEditingTopic(null)}
        >
          <div className="ui-dialog-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Chỉnh sửa chủ đề</h3>
              <button
                type="button"
                className="ui-dialog-close"
                aria-label="Đóng"
                disabled={updatingTopic}
                onClick={() => setEditingTopic(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateTopic} className="space-y-4">
              <div>
                <label className="auth-form-label">Tên chủ đề *</label>
                <input
                  type="text"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={editTopicName}
                  onChange={(e) => setEditTopicName(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Mô tả</label>
                <textarea
                  rows={3}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={editTopicDesc}
                  onChange={(e) => setEditTopicDesc(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Trạng thái</label>
                <select
                  className="enterprise-select w-full p-2.5 mt-1"
                  value={editTopicStatus}
                  onChange={(e) => setEditTopicStatus(Number(e.target.value) as TopicStatusValue)}
                >
                  <option value={1}>Đang hoạt động</option>
                  <option value={2}>Tạm ngưng</option>
                </select>
              </div>

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={updatingTopic}
                  onClick={() => setEditingTopic(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={updatingTopic}>
                  {updatingTopic ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingDeadline && (
        <div
          className="ui-dialog-overlay"
          onClick={() => !updatingDeadline && setEditingDeadline(null)}
        >
          <div className="ui-dialog-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Chỉnh sửa mốc thời hạn</h3>
              <button
                type="button"
                className="ui-dialog-close"
                aria-label="Đóng"
                disabled={updatingDeadline}
                onClick={() => setEditingDeadline(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateDeadline} className="space-y-4">
              <div>
                <label className="auth-form-label">Loại mốc hạn *</label>
                <select
                  className="enterprise-select w-full p-2.5 mt-1"
                  value={editDeadlineType}
                  onChange={(e) =>
                    setEditDeadlineType(Number(e.target.value) as DeadlineTypeValue)
                  }
                >
                  {Object.entries(DEADLINE_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="auth-form-label">Tên mốc thời hạn *</label>
                <input
                  type="text"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={editDeadlineName}
                  onChange={(e) => setEditDeadlineName(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Hạn chót *</label>
                <input
                  type="datetime-local"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={editDeadlineDueDate}
                  onChange={(e) => setEditDeadlineDueDate(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Ghi chú</label>
                <textarea
                  rows={2}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={editDeadlineDesc}
                  onChange={(e) => setEditDeadlineDesc(e.target.value)}
                />
              </div>

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={updatingDeadline}
                  onClick={() => setEditingDeadline(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={updatingDeadline}>
                  {updatingDeadline ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!confirmState}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        variant="danger"
        loading={runningConfirm}
        onConfirm={async () => {
          if (!confirmState) return
          setRunningConfirm(true)
          try {
            await confirmState.action()
            setConfirmState(null)
          } catch (err) {
            toast.error(getApiErrorMessage(err))
          } finally {
            setRunningConfirm(false)
          }
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}
