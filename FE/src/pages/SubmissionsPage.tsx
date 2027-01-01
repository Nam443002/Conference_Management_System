import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Search, UploadCloud, X } from 'lucide-react'
import { useToast } from '../components/ui/ToastProvider'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { conferencesApi, type ConferenceDto } from '../api/conferencesApi'
import { documentsApi } from '../api/documentsApi'
import {
  papersApi,
  type BackendPaperDto,
  type PaperStatusCode,
} from '../api/papersApi'
import { PaperStatusBadge } from '../components/ui/PaperStatusBadge'
import { getApiErrorMessage } from '../types/apiResponse'

export const SubmissionsPage: React.FC = () => {
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [papers, setPapers] = useState<BackendPaperDto[]>([])
  const [conferences, setConferences] = useState<ConferenceDto[]>([])
  const [loading, setLoading] = useState(true)
  const [papersError, setPapersError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const [search, setSearch] = useState('')
  const [conferenceFilter, setConferenceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') ?? '')

  const handleStatusTab = (val: string) => {
    setStatusFilter(val)
    const next = new URLSearchParams(searchParams)
    if (val) next.set('status', val)
    else next.delete('status')
    setSearchParams(next, { replace: true })
  }

  const [showAddModal, setShowAddModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [selectedConferenceId, setSelectedConferenceId] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newAbstract, setNewAbstract] = useState('')
  const [newKeywords, setNewKeywords] = useState('')
  const [newTopicId, setNewTopicId] = useState('')
  const [selectedPdf, setSelectedPdf] = useState<File | null>(null)

  const openConferences = conferences.filter((c) => c.status === 2)
  const activeConfTopics =
    conferences
      .find((c) => c.id === selectedConferenceId)
      ?.topics.filter((t) => t.status === 1) ?? []

  const fetchData = useCallback(async () => {
    const seq = ++requestSeqRef.current
    const [paperRes, confRes] = await Promise.allSettled([
      papersApi.getAll({
        conferenceId: conferenceFilter || undefined,
        status: statusFilter ? (Number(statusFilter) as PaperStatusCode) : undefined,
        search: search.trim() || undefined,
      }),
      conferencesApi.getAll(),
    ])

    if (seq !== requestSeqRef.current) return

    let toastMsg: string | null = null

    if (confRes.status === 'fulfilled') {
      setConferences(confRes.value)
      const firstOpen = confRes.value.find((c) => c.status === 2)
      if (firstOpen) {
        setSelectedConferenceId((prev) => prev || firstOpen.id)
      }
    } else {
      toastMsg = getApiErrorMessage(confRes.reason)
    }

    if (paperRes.status === 'fulfilled') {
      setPapers(paperRes.value)
      setPapersError(null)
    } else {
      const msg = getApiErrorMessage(paperRes.reason)
      setPapersError(msg)
      toastMsg = msg
    }

    setLoading(false)

    if (toastMsg) {
      toast.error(toastMsg)
    }
  }, [conferenceFilter, search, statusFilter, toast])

  const handleRetry = () => {
    setLoading(true)
    setPapersError(null)
    void fetchData()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void fetchData()
    })
    return () => {
      active = false
    }
  }, [fetchData])

  const handleSubmitPaper = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedConferenceId) {
      toast.warning('Hiện chưa có hội thảo nào đang mở cổng nhận bài.')
      return
    }
    setSubmitting(true)
    try {
      let documentId: string | undefined
      let fileName: string | undefined
      let fileSize: number | undefined

      if (selectedPdf) {
        const stored = await documentsApi.uploadPdf(selectedPdf)
        documentId = stored.id
        fileName = stored.originalFileName
        fileSize = stored.length
      }

      const created = await papersApi.submit({
        conferenceId: selectedConferenceId,
        title: newTitle.trim(),
        abstract: newAbstract.trim(),
        keywords: newKeywords.trim() || undefined,
        primaryTopicId: newTopicId || undefined,
        documentId,
        fileName,
        fileSize,
      })

      toast.success(`Đã nộp bài báo ${created.code} thành công.`)
      setShowAddModal(false)
      setNewTitle('')
      setNewAbstract('')
      setNewKeywords('')
      setNewTopicId('')
      setSelectedPdf(null)
      await fetchData()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const statusTabs = [
    { val: '', label: 'Tất cả' },
    { val: '1', label: 'Mới nộp' },
    { val: '2', label: 'Đang phản biện' },
    { val: '3', label: 'Cần chỉnh sửa' },
    { val: '4', label: 'Chấp nhận' },
    { val: '5', label: 'Từ chối' },
    { val: '6', label: 'Đã rút' },
  ]

  return (
    <div className="page-container swiss-page">
      <section className="swiss-page-masthead">
        <div>
          <div className="swiss-kicker">DANH MỤC LƯU TRỮ · BẢN THẢO KHOA HỌC</div>
          <h1 className="swiss-h1">Danh sách Bài nộp Khoa học</h1>
          <p className="view-sub-text">
            Tra cứu mã bản thảo, lọc theo hội thảo và theo dõi tiến độ phản biện kín hai chiều.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="btn btn-primary"
          disabled={openConferences.length === 0}
          title={
            openConferences.length === 0
              ? 'Chưa có hội thảo nào ở trạng thái Đang mở nhận bài'
              : 'Nộp bài báo mới'
          }
        >
          <Plus size={15} />
          <span>Nộp bài báo mới</span>
        </button>
      </section>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="swiss-status-tabs" role="tablist" aria-label="Lọc theo trạng thái bài nộp">
          {statusTabs.map((tab) => (
            <button
              key={tab.val || 'all'}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.val}
              className={`swiss-status-tab ${statusFilter === tab.val ? 'active' : ''}`}
              onClick={() => handleStatusTab(tab.val)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            <div className="filter-search-box">
              <Search size={14} className="filter-search-icon" />
              <input
                type="text"
                placeholder="Tìm theo mã bài, tiêu đề, từ khóa..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="filter-search-input"
              />
            </div>

            <select
              value={conferenceFilter}
              onChange={(e) => setConferenceFilter(e.target.value)}
              className="filter-select-craft"
            >
              <option value="">Hội thảo: Tất cả</option>
              {conferences.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.acronym}
                </option>
              ))}
            </select>
          </div>
          <span className="filter-results-count font-mono-code">
            {papersError ? 'Lỗi tải dữ liệu' : `Hiển thị ${papers.length} bản thảo`}
          </span>
        </div>

        {papersError ? (
          <ErrorStateBlock message={papersError} onRetry={handleRetry} />
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>MÃ BÀI</th>
                  <th>TIÊU ĐỀ BẢN THẢO</th>
                  <th>HỘI THẢO</th>
                  <th>TÁC GIẢ</th>
                  <th>TRẠNG THÁI</th>
                  <th>PHẢN BIỆN</th>
                  <th>NGÀY NỘP</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                      Đang tải danh sách bài báo...
                    </td>
                  </tr>
                ) : papers.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                      Chưa có dữ liệu.
                    </td>
                  </tr>
                ) : (
                  papers.map((paper) => {
                    const revCount = paper.reviews.length
                    return (
                      <tr key={paper.id}>
                        <td className="font-mono-code">
                          <Link
                            to={`/submissions/${paper.id}`}
                            className="table-code-link"
                          >
                            {paper.code}
                          </Link>
                        </td>
                        <td style={{ maxWidth: '320px' }}>
                          <Link
                            to={`/submissions/${paper.id}`}
                            className="hover-underline table-serif-title"
                          >
                            {paper.title}
                          </Link>
                        </td>
                        <td>
                          <span className="conf-pill">{paper.conferenceAcronym}</span>
                        </td>
                        <td className="text-xs text-slate-600">
                          {paper.authors.length > 0
                            ? paper.authors.map((a) => a.fullName).join(', ')
                            : 'Ẩn danh (Double-blind)'}
                        </td>
                        <td>
                          <PaperStatusBadge status={paper.status} />
                        </td>
                        <td>
                          <span className="review-pips">
                            {[0, 1, 2].map((i) => (
                              <span
                                key={i}
                                className={`review-pip ${i < Math.min(3, revCount) ? 'filled' : ''}`}
                                aria-hidden="true"
                              />
                            ))}
                            <span className="font-mono-code text-xs text-slate-600">
                              {revCount}/3
                            </span>
                          </span>
                        </td>
                        <td className="font-mono-code text-xs text-slate-500">
                          {new Date(paper.createdAt).toLocaleDateString('vi-VN')}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

        {showAddModal && (
          <div className="ui-dialog-overlay" onClick={() => !submitting && setShowAddModal(false)}>
            <div
              className="ui-dialog-panel"
              style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ui-dialog-header">
                <h3 className="ui-dialog-title">Nộp bài báo khoa học mới</h3>
                <button
                  type="button"
                  className="ui-dialog-close"
                  onClick={() => setShowAddModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmitPaper} className="space-y-4">
                <div>
                  <label className="auth-form-label">Hội thảo đang mở nhận bài *</label>
                  <select
                    required
                    className="enterprise-select w-full p-2.5 mt-1"
                    value={selectedConferenceId}
                    onChange={(e) => {
                      setSelectedConferenceId(e.target.value)
                      setNewTopicId('')
                    }}
                  >
                    {openConferences.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.acronym} – {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="auth-form-label">Chủ đề chính</label>
                  <select
                    className="enterprise-select w-full p-2.5 mt-1"
                    value={newTopicId}
                    onChange={(e) => setNewTopicId(e.target.value)}
                  >
                    <option value="">-- Chọn chủ đề --</option>
                    {activeConfTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="auth-form-label">Tiêu đề bài báo *</label>
                  <input
                    type="text"
                    required
                    placeholder="Nhập tên bài báo..."
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="enterprise-input w-full p-2.5 mt-1"
                  />
                </div>

                <div>
                  <label className="auth-form-label">Tóm tắt (Abstract) *</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Nhập tóm tắt nội dung nghiên cứu..."
                    value={newAbstract}
                    onChange={(e) => setNewAbstract(e.target.value)}
                    className="enterprise-input w-full p-2.5 mt-1"
                  />
                </div>

                <div>
                  <label className="auth-form-label">Từ khóa (cách nhau bằng dấu phẩy)</label>
                  <input
                    type="text"
                    placeholder="AI, Machine Learning, NLP"
                    value={newKeywords}
                    onChange={(e) => setNewKeywords(e.target.value)}
                    className="enterprise-input w-full p-2.5 mt-1"
                  />
                </div>

                <div>
                  <label className="auth-form-label">Tệp bản thảo PDF (tùy chọn)</label>
                  <label className="btn btn-secondary w-full mt-1" style={{ cursor: 'pointer' }}>
                    <UploadCloud size={15} />
                    <span>{selectedPdf ? selectedPdf.name : 'Chọn tệp PDF bản thảo'}</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      hidden
                      onChange={(e) => setSelectedPdf(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>

                <div className="ui-dialog-actions">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="btn btn-secondary"
                    disabled={submitting}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Đang nộp bài...' : 'Xác nhận nộp bài'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
  )
}
