import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, UploadCloud, X } from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'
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

  const [papers, setPapers] = useState<BackendPaperDto[]>([])
  const [conferences, setConferences] = useState<ConferenceDto[]>([])
  const [loading, setLoading] = useState(true)
  const [papersError, setPapersError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const [search, setSearch] = useState('')
  const [conferenceFilter, setConferenceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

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

  return (
    <>
      <TopHeader showSearch={false} />

      <div className="page-container">
        <div className="view-header-bar">
          <div>
            <h1 className="view-title-main">Danh sách Bài nộp Khoa học</h1>
            <p className="view-sub-text">
              Quản lý bản thảo, theo dõi phản biện kín và trạng thái xét duyệt từ cơ sở dữ liệu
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
            <Plus size={16} />
            <span>Nộp bài báo mới</span>
          </button>
        </div>

        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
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

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="filter-select-craft"
              >
                <option value="">Trạng thái: Tất cả</option>
                <option value="1">Mới nộp</option>
                <option value="2">Đang phản biện</option>
                <option value="3">Cần chỉnh sửa</option>
                <option value="4">Chấp nhận</option>
                <option value="5">Từ chối</option>
                <option value="6">Đã rút</option>
              </select>
            </div>
            <span className="filter-results-count tabular-nums">
              {papersError ? 'Lỗi tải dữ liệu' : `${papers.length} bài báo`}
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
                    <th>TIÊU ĐỀ BÀI BÁO</th>
                    <th>HỘI THẢO</th>
                    <th>TÁC GIẢ</th>
                    <th>CHỦ ĐỀ</th>
                    <th>TRẠNG THÁI</th>
                    <th>PHẢN BIỆN</th>
                    <th>NGÀY NỘP</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                        Đang tải danh sách bài báo...
                      </td>
                    </tr>
                  ) : papers.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                        Chưa có dữ liệu.
                      </td>
                    </tr>
                  ) : (
                    papers.map((paper) => (
                      <tr key={paper.id}>
                        <td className="font-mono-code font-semibold">
                          <Link
                            to={`/submissions/${paper.id}`}
                            style={{ color: '#2563eb', textDecoration: 'none' }}
                          >
                            {paper.code}
                          </Link>
                        </td>
                        <td style={{ maxWidth: '300px', fontWeight: 600 }}>
                          <Link
                            to={`/submissions/${paper.id}`}
                            className="hover-underline"
                            style={{ color: '#0f172a', textDecoration: 'none' }}
                          >
                            {paper.title}
                          </Link>
                        </td>
                        <td className="font-mono-code text-xs">{paper.conferenceAcronym}</td>
                        <td className="text-xs text-slate-600">
                          {paper.authors.length > 0
                            ? paper.authors.map((a) => a.fullName).join(', ')
                            : 'Ẩn danh (Double-blind)'}
                        </td>
                        <td>
                          <span className="badge badge-blue">
                            {paper.primaryTopicName || 'Chưa phân chủ đề'}
                          </span>
                        </td>
                        <td>
                          <PaperStatusBadge status={paper.status} />
                        </td>
                        <td className="tabular-nums text-xs text-slate-600">
                          {paper.reviews.length} phân công
                        </td>
                        <td className="tabular-nums text-xs text-slate-500">
                          {new Date(paper.createdAt).toLocaleDateString('vi-VN')}
                        </td>
                      </tr>
                    ))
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
    </>
  )
}
