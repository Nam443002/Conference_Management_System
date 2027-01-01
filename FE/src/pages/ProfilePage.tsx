import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Mail,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react'
import { authApi } from '../api/authApi'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { PasswordStrengthIndicator } from '../components/PasswordStrengthIndicator'
import { CountrySelect } from '../components/CountrySelect'
import { PhoneInput } from '../components/PhoneInput'
import {
  DEFAULT_COUNTRY,
  findCountryByValue,
  parsePhoneValue,
  replacePhoneDialCode,
} from '../data/countries'
import { isStrongPassword } from '../utils/passwordStrength'
import { getApiErrorMessage } from '../types/apiResponse'

const PHONE_FORMAT_REGEX = /^\+?[0-9\s\-().]{9,25}$/
const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const ALLOWED_AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const ALLOWED_AVATAR_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const MAX_ACADEMIC_PROOF_BYTES = 10 * 1024 * 1024
const ALLOWED_PROOF_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
])
const ALLOWED_PROOF_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png'])

function validatePhoneNumber(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return 'Vui lòng nhập số điện thoại.'
  }
  if (trimmed.length > 30 || !PHONE_FORMAT_REGEX.test(trimmed)) {
    return 'Số điện thoại không hợp lệ (chỉ gồm 9–15 chữ số, có thể bắt đầu bằng dấu +).'
  }
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 9 || digits.length > 15) {
    return 'Số điện thoại phải chứa từ 9 đến 15 chữ số.'
  }
  return null
}

function getInitials(name?: string | null): string {
  if (!name?.trim()) return 'U'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatDateTimeVi(isoString?: string | null): string {
  if (!isoString) return 'Chưa ghi nhận'
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return 'Chưa ghi nhận'
  return parsed.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const ProfileAvatarPreview: React.FC<{
  src?: string | null
  fullName?: string | null
}> = ({ src, fullName }) => {
  const [failed, setFailed] = useState(false)

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={fullName || 'Ảnh đại diện'}
        onError={() => setFailed(true)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          borderRadius: '9999px',
          display: 'block',
        }}
      />
    )
  }

  return <span>{getInitials(fullName)}</span>
}

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth()
  const { theme, setTheme } = useTheme()
  const toast = useToast()
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const academicProofInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [deletingAvatar, setDeletingAvatar] = useState(false)
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null)
  const [uploadingProof, setUploadingProof] = useState(false)
  const [deletingProof, setDeletingProof] = useState(false)
  const [viewingProof, setViewingProof] = useState(false)
  const [confirmDeleteProofOpen, setConfirmDeleteProofOpen] = useState(false)

  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [organization, setOrganization] = useState(user?.organization ?? '')
  const [country, setCountry] = useState(user?.country ?? 'Vietnam')
  const [academicTitle, setAcademicTitle] = useState(user?.academicTitle ?? '')
  const [department, setDepartment] = useState(user?.department ?? '')
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '')
  const [dialCountryCode, setDialCountryCode] = useState<string>(() => {
    const initialCountry = findCountryByValue(user?.country) ?? DEFAULT_COUNTRY
    return parsePhoneValue(user?.phoneNumber, initialCountry).dialCountry.code
  })
  const [orcid, setOrcid] = useState(user?.orcid ?? '')
  const [researchFields, setResearchFields] = useState(user?.researchFields ?? '')
  const [profileUrl, setProfileUrl] = useState(user?.profileUrl ?? '')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const loadProfile = useCallback(async () => {
    try {
      const me = await authApi.getMe()
      updateUser(me)
      setFullName(me.fullName)
      setOrganization(me.organization ?? '')
      setCountry(me.country ?? 'Vietnam')
      setAcademicTitle(me.academicTitle ?? '')
      setDepartment(me.department ?? '')
      setPhoneNumber(me.phoneNumber ?? '')
      setDialCountryCode(
        parsePhoneValue(me.phoneNumber, findCountryByValue(me.country) ?? DEFAULT_COUNTRY)
          .dialCountry.code,
      )
      setPhoneError(null)
      setOrcid(me.orcid ?? '')
      setResearchFields(me.researchFields ?? '')
      setProfileUrl(me.profileUrl ?? '')
      setLoadError(null)
    } catch (err) {
      const msg = getApiErrorMessage(err)
      setLoadError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [toast, updateUser])

  const handleRetry = () => {
    setLoading(true)
    setLoadError(null)
    void loadProfile()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadProfile()
    })
    return () => {
      active = false
    }
  }, [loadProfile])

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl)
      }
    }
  }, [avatarPreviewUrl])

  const handleCountryChange = (nextCountry: string) => {
    const previousCountry = findCountryByValue(country)
    setCountry(nextCountry)

    const matched = findCountryByValue(nextCountry)
    if (matched) {
      setDialCountryCode(matched.code)
      if (phoneNumber.trim()) {
        const updatedPhone = replacePhoneDialCode(phoneNumber, matched.dialCode, previousCountry)
        setPhoneNumber(updatedPhone)
        if (phoneError) {
          setPhoneError(validatePhoneNumber(updatedPhone))
        }
      }
    }
  }

  const handleSelectAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const ext = file.name.includes('.') ? `.${file.name.split('.').pop()?.toLowerCase()}` : ''
    const validMime = !file.type || ALLOWED_AVATAR_MIME_TYPES.has(file.type.toLowerCase())
    if (!ALLOWED_AVATAR_EXTENSIONS.has(ext) || !validMime) {
      toast.error('Chỉ chấp nhận tệp ảnh định dạng JPG, JPEG, PNG hoặc WEBP.')
      return
    }

    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      toast.error('Dung lượng ảnh đại diện tối đa là 5MB.')
      return
    }

    const previewUrl = URL.createObjectURL(file)
    setAvatarPreviewUrl(previewUrl)
    setUploadingAvatar(true)

    try {
      const result = await authApi.uploadAvatar(file)
      if (user) {
        updateUser({
          ...user,
          avatarUrl: result.avatarUrl,
        })
      }
      toast.success(result.message)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setUploadingAvatar(false)
      setAvatarPreviewUrl(null)
    }
  }

  const handleDeleteAvatar = async () => {
    if (!user?.avatarUrl) return
    setDeletingAvatar(true)
    try {
      const res = await authApi.deleteAvatar()
      updateUser({
        ...user,
        avatarUrl: null,
      })
      toast.success(res.message)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setDeletingAvatar(false)
    }
  }

  const handleSelectAcademicProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const ext = file.name.includes('.') ? `.${file.name.split('.').pop()?.toLowerCase()}` : ''
    const validMime = !file.type || ALLOWED_PROOF_MIME_TYPES.has(file.type.toLowerCase())
    if (!ALLOWED_PROOF_EXTENSIONS.has(ext) || !validMime) {
      toast.error('Chỉ chấp nhận tệp PDF, JPG, JPEG hoặc PNG.')
      return
    }

    if (file.size <= 0 || file.size > MAX_ACADEMIC_PROOF_BYTES) {
      toast.error('Dung lượng tài liệu minh chứng tối đa là 10MB.')
      return
    }

    setUploadingProof(true)
    try {
      const result = await authApi.uploadAcademicProof(file)
      if (user) {
        updateUser({
          ...user,
          academicProofFileName: result.academicProofFileName,
          hasAcademicProof: result.hasAcademicProof,
        })
      }
      toast.success(result.message)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setUploadingProof(false)
    }
  }

  const handleViewAcademicProof = async () => {
    if (!user?.id || !user.hasAcademicProof) return
    setViewingProof(true)
    try {
      const blob = await authApi.fetchAcademicProofBlob(user.id)
      const blobUrl = URL.createObjectURL(blob)
      const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer')
      if (!opened) {
        const link = document.createElement('a')
        link.href = blobUrl
        link.download = user.academicProofFileName || 'academic-proof'
        link.click()
      }
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setViewingProof(false)
    }
  }

  const handleConfirmDeleteAcademicProof = async () => {
    if (!user?.hasAcademicProof) return
    setDeletingProof(true)
    try {
      const res = await authApi.deleteAcademicProof()
      updateUser({
        ...user,
        academicProofFileName: null,
        hasAcademicProof: false,
      })
      setConfirmDeleteProofOpen(false)
      toast.success(res.message)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setDeletingProof(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()

    const phoneValidationError = validatePhoneNumber(phoneNumber)
    if (phoneValidationError) {
      setPhoneError(phoneValidationError)
      return
    }
    setPhoneError(null)

    setSavingProfile(true)
    try {
      const updated = await authApi.updateProfile({
        fullName: fullName.trim(),
        organization: organization.trim(),
        country: country.trim(),
        academicTitle: academicTitle.trim() || undefined,
        department: department.trim() || undefined,
        phoneNumber: phoneNumber.trim(),
        orcid: orcid.trim() || undefined,
        researchFields: researchFields.trim() || undefined,
        profileUrl: profileUrl.trim() || undefined,
      })
      updateUser(updated)
      toast.success('Đã cập nhật hồ sơ cá nhân thành công.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingProfile(false)
    }
  }

  const isNewPasswordStrong = isStrongPassword(newPassword)
  const passwordsMatch =
    confirmNewPassword.length > 0 && newPassword === confirmNewPassword
  const canSubmitPassword =
    currentPassword.length > 0 && isNewPasswordStrong && passwordsMatch

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isNewPasswordStrong) {
      toast.warning(
        'Mật khẩu mới phải đạt đủ 5 tiêu chí (tối thiểu 8 ký tự, chữ hoa, chữ thường, chữ số và ký tự đặc biệt).',
      )
      return
    }
    if (newPassword !== confirmNewPassword) {
      toast.warning('Mật khẩu xác nhận không khớp.')
      return
    }
    setChangingPassword(true)
    try {
      const res = await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      })
      toast.success(res.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setShowCurrentPassword(false)
      setShowNewPassword(false)
      setShowConfirmPassword(false)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setChangingPassword(false)
    }
  }

  const displayedAvatarSrc = avatarPreviewUrl || user?.avatarUrl
  const isVerified = user?.status === 1 || Boolean(user?.emailVerifiedAt)
  const summarySubtitle = [academicTitle.trim(), organization.trim()].filter(Boolean).join(' · ')
  const isProofPdf = (user?.academicProofFileName ?? '').toLowerCase().endsWith('.pdf')

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Hồ sơ cá nhân &amp; Bảo mật</h1>
          <p className="view-sub-text">
            Quản lý ảnh đại diện, thông tin liên hệ, hồ sơ học thuật và bảo mật tài khoản
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
          <p style={{ color: '#64748b' }}>Đang tải hồ sơ tài khoản...</p>
        </div>
      ) : loadError ? (
        <div className="card">
          <ErrorStateBlock message={loadError} onRetry={handleRetry} />
        </div>
      ) : (
        <div className="profile-layout-grid">
          {/* CỘT TRÁI */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Box 1 — Ảnh đại diện */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <Camera size={17} color="var(--primary)" />
                  <span>Ảnh đại diện</span>
                </h2>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: '14px',
                  paddingTop: '4px',
                }}
              >
                {/* Avatar 104px + Camera Button */}
                <div style={{ position: 'relative', width: '104px', height: '104px' }}>
                  <div
                    style={{
                      width: '104px',
                      height: '104px',
                      borderRadius: '9999px',
                      background: 'linear-gradient(135deg, var(--primary-deep), var(--primary))',
                      color: '#ffffff',
                      fontSize: '30px',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                      border: '3px solid var(--bg-surface)',
                      boxShadow: '0 4px 14px rgba(15, 23, 42, 0.18)',
                    }}
                  >
                    <ProfileAvatarPreview
                      key={displayedAvatarSrc ?? 'initials'}
                      src={displayedAvatarSrc}
                      fullName={fullName || user?.fullName}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar || deletingAvatar}
                    aria-label="Chọn ảnh đại diện"
                    title="Đổi ảnh đại diện"
                    style={{
                      position: 'absolute',
                      right: '0px',
                      bottom: '0px',
                      width: '32px',
                      height: '32px',
                      borderRadius: '9999px',
                      backgroundColor: 'var(--primary)',
                      color: '#ffffff',
                      border: '2px solid var(--bg-surface)',
                      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.25)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: uploadingAvatar ? 'wait' : 'pointer',
                    }}
                  >
                    <Camera size={15} />
                  </button>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSelectAvatarFile}
                    style={{ display: 'none' }}
                  />
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={uploadingAvatar || deletingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    style={{ padding: '7px 12px', fontSize: '12.5px' }}
                  >
                    <Camera size={14} />
                    <span>{uploadingAvatar ? 'Đang tải lên...' : 'Đổi ảnh đại diện'}</span>
                  </button>

                  {user?.avatarUrl && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={uploadingAvatar || deletingAvatar}
                      onClick={handleDeleteAvatar}
                      style={{
                        padding: '7px 12px',
                        fontSize: '12.5px',
                        color: 'var(--danger)',
                        borderColor: 'var(--danger-border)',
                      }}
                    >
                      <Trash2 size={14} />
                      <span>{deletingAvatar ? 'Đang xóa...' : 'Xóa ảnh'}</span>
                    </button>
                  )}
                </div>

                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                  Hỗ trợ JPG, PNG, WEBP · Tối đa 5MB
                </p>
              </div>

              {/* Account Summary */}
              <div
                style={{
                  marginTop: '18px',
                  paddingTop: '16px',
                  borderTop: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-main)' }}>
                    {fullName.trim() || user?.fullName || 'Người dùng'}
                  </div>
                  {summarySubtitle && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                        color: 'var(--text-secondary)',
                        marginTop: '4px',
                      }}
                    >
                      <Building2 size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                      <span>{summarySubtitle}</span>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    wordBreak: 'break-word',
                  }}
                >
                  <Mail size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  <span>{user?.email}</span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                    paddingTop: '4px',
                  }}
                >
                  <span className={isVerified ? 'badge badge-green' : 'badge badge-amber'}>
                    <CheckCircle2 size={13} />
                    <span>{isVerified ? 'Đã xác minh' : 'Chờ xác minh'}</span>
                  </span>

                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '12px',
                      color: 'var(--text-muted)',
                    }}
                    title="Thời gian đăng nhập gần nhất"
                  >
                    <Clock size={13} />
                    <span>{formatDateTimeVi(user?.lastLoginAt)}</span>
                  </span>
                </div>
              </div>
            </section>

            {/* Box 2 — Giao diện hiển thị */}
            <section className="card">
              <div className="card-header" style={{ marginBottom: '10px' }}>
                <h2 className="card-title">
                  <Palette size={17} color="var(--primary)" />
                  <span>Giao diện hiển thị</span>
                </h2>
              </div>

              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginBottom: '14px' }}>
                Tùy chỉnh chế độ màu hiển thị trên toàn hệ thống
              </p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '12px',
                }}
              >
                {/* Light Option */}
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    padding: '10px',
                    borderRadius: '3px',
                    border:
                      theme === 'light'
                        ? '2px solid var(--primary)'
                        : '1px solid var(--border-light)',
                    backgroundColor:
                      theme === 'light' ? 'var(--primary-light)' : 'var(--bg-app)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}
                >
                  {/* Mini Light UI Preview */}
                  <div
                    style={{
                      height: '58px',
                      borderRadius: '2px',
                      backgroundColor: '#FAF8F5',
                      border: '1px solid #E4E0D8',
                      padding: '6px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span
                        style={{
                          width: '12px',
                          height: '4px',
                          borderRadius: '1px',
                          backgroundColor: '#1B4332',
                        }}
                      />
                      <span
                        style={{
                          flex: 1,
                          height: '4px',
                          borderRadius: '1px',
                          backgroundColor: '#D6D1C6',
                        }}
                      />
                    </div>
                    <div
                      style={{
                        flex: 1,
                        borderRadius: '2px',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E4E0D8',
                        padding: '5px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                    >
                      <span
                        style={{
                          width: '72%',
                          height: '4px',
                          borderRadius: '1px',
                          backgroundColor: '#161816',
                        }}
                      />
                      <span
                        style={{
                          width: '48%',
                          height: '3.5px',
                          borderRadius: '1px',
                          backgroundColor: '#767B75',
                        }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '6px',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: theme === 'light' ? 'var(--primary)' : 'var(--text-main)',
                      }}
                    >
                      <Sun size={14} />
                      <span>Sáng</span>
                    </span>
                    {theme === 'light' && (
                      <span
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '9999px',
                          backgroundColor: '#16A34A',
                          color: '#FFFFFF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>

                {/* Dark Option */}
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    padding: '10px',
                    borderRadius: '3px',
                    border:
                      theme === 'dark'
                        ? '2px solid var(--primary)'
                        : '1px solid var(--border-light)',
                    backgroundColor:
                      theme === 'dark' ? 'var(--primary-light)' : 'var(--bg-app)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}
                >
                  {/* Mini Dark UI Preview */}
                  <div
                    style={{
                      height: '58px',
                      borderRadius: '2px',
                      backgroundColor: '#161816',
                      border: '1px solid #2D312D',
                      padding: '6px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span
                        style={{
                          width: '12px',
                          height: '4px',
                          borderRadius: '1px',
                          backgroundColor: '#5CC494',
                        }}
                      />
                      <span
                        style={{
                          flex: 1,
                          height: '4px',
                          borderRadius: '1px',
                          backgroundColor: '#343934',
                        }}
                      />
                    </div>
                    <div
                      style={{
                        flex: 1,
                        borderRadius: '2px',
                        backgroundColor: '#1D201D',
                        border: '1px solid #2D312D',
                        padding: '5px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                    >
                      <span
                        style={{
                          width: '72%',
                          height: '4px',
                          borderRadius: '1px',
                          backgroundColor: '#EFECE6',
                        }}
                      />
                      <span
                        style={{
                          width: '48%',
                          height: '3.5px',
                          borderRadius: '1px',
                          backgroundColor: '#7E827C',
                        }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '6px',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                        fontWeight: 600,
                        color: theme === 'dark' ? 'var(--primary)' : 'var(--text-main)',
                      }}
                    >
                      <Moon size={14} />
                      <span>Tối</span>
                    </span>
                    {theme === 'dark' && (
                      <span
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '9999px',
                          backgroundColor: '#16A34A',
                          color: '#FFFFFF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>
              </div>
            </section>

            {/* Box 3 — Bảo mật & Đổi mật khẩu */}
            <form onSubmit={handleChangePassword} className="card space-y-4">
              <div className="card-header">
                <h2 className="card-title">
                  <ShieldCheck size={17} color="var(--primary)" />
                  <span>Bảo mật &amp; Đổi mật khẩu</span>
                </h2>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cp-current">
                  Mật khẩu hiện tại *
                </label>
                <div style={{ position: 'relative', marginTop: '4px' }}>
                  <input
                    id="cp-current"
                    type={showCurrentPassword ? 'text' : 'password'}
                    required
                    className="enterprise-input w-full p-2.5"
                    style={{ paddingRight: '40px' }}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showCurrentPassword ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: '4px',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cp-new">
                  Mật khẩu mới *
                </label>
                <div style={{ position: 'relative', marginTop: '4px' }}>
                  <input
                    id="cp-new"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    className="enterprise-input w-full p-2.5"
                    style={{ paddingRight: '40px' }}
                    placeholder="Tối thiểu 8 ký tự"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: '4px',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <PasswordStrengthIndicator password={newPassword} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cp-confirm">
                  Xác nhận mật khẩu mới *
                </label>
                <div style={{ position: 'relative', marginTop: '4px' }}>
                  <input
                    id="cp-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    className="enterprise-input w-full p-2.5"
                    style={{ paddingRight: '40px' }}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword
                        ? 'Ẩn xác nhận mật khẩu mới'
                        : 'Hiện xác nhận mật khẩu mới'
                    }
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: '4px',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {confirmNewPassword.length > 0 && newPassword !== confirmNewPassword && (
                  <p style={{ fontSize: '12px', color: '#ef4444', marginTop: '4px', marginBottom: 0 }}>
                    Mật khẩu xác nhận không khớp.
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
                <button
                  type="submit"
                  disabled={changingPassword || !canSubmitPassword}
                  className="btn btn-primary"
                >
                  <KeyRound size={15} />
                  <span>{changingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* CỘT PHẢI: Box 3 & Box 4 trong cùng 1 form */}
          <form
            onSubmit={handleSaveProfile}
            style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
          >
            {/* Box 3 — Thông tin tài khoản & Liên hệ */}
            <section className="card space-y-4">
              <div className="card-header">
                <h2 className="card-title">
                  <UserIcon size={17} color="var(--primary)" />
                  <span>Thông tin tài khoản &amp; Liên hệ</span>
                </h2>
              </div>

              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label" htmlFor="profile-fullname">
                    Họ và tên *
                  </label>
                  <input
                    id="profile-fullname"
                    type="text"
                    required
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="profile-email">
                    Email *
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    required
                    disabled
                    className="enterprise-input w-full p-2.5 mt-1 bg-slate-50 text-slate-500"
                    value={user?.email ?? ''}
                  />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="profile-country">
                    Quốc gia *
                  </label>
                  <CountrySelect
                    id="profile-country"
                    value={country}
                    onChange={handleCountryChange}
                    required
                  />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="profile-phone">
                    Số điện thoại *
                  </label>
                  <PhoneInput
                    id="profile-phone"
                    value={phoneNumber}
                    dialCountryCode={dialCountryCode}
                    onDialCountryChange={(nextDialCountry) => {
                      setDialCountryCode(nextDialCountry.code)
                    }}
                    countryValue={country}
                    required
                    hasError={Boolean(phoneError)}
                    ariaDescribedBy={phoneError ? 'profile-phone-error' : undefined}
                    onChange={(nextPhone) => {
                      setPhoneNumber(nextPhone)
                      if (phoneError) {
                        setPhoneError(validatePhoneNumber(nextPhone))
                      }
                    }}
                    onBlur={() => {
                      if (phoneNumber.trim().length > 0 || phoneError) {
                        setPhoneError(validatePhoneNumber(phoneNumber))
                      }
                    }}
                  />
                  {phoneError && (
                    <p
                      id="profile-phone-error"
                      role="alert"
                      style={{
                        fontSize: '12px',
                        color: '#dc2626',
                        marginTop: '4px',
                        marginBottom: 0,
                        fontWeight: 500,
                      }}
                    >
                      {phoneError}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="profile-org">
                  Đơn vị công tác *
                </label>
                <input
                  id="profile-org"
                  type="text"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                />
              </div>
            </section>

            {/* Box 4 — Thông tin học thuật & Nghiên cứu */}
            <section className="card space-y-4">
              <div className="card-header">
                <h2 className="card-title">
                  <BookOpen size={17} color="var(--primary)" />
                  <span>Thông tin học thuật &amp; Nghiên cứu</span>
                </h2>
              </div>

              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label" htmlFor="profile-title">
                    Học hàm / Học vị
                  </label>
                  <input
                    id="profile-title"
                    type="text"
                    className="enterprise-input w-full p-2.5 mt-1"
                    placeholder="VD: TS., PGS.TS."
                    value={academicTitle}
                    onChange={(e) => setAcademicTitle(e.target.value)}
                  />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="profile-dept">
                    Khoa / Phòng ban
                  </label>
                  <input
                    id="profile-dept"
                    type="text"
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
              </div>

              {/* Tài liệu minh chứng học vị */}
              <div>
                <label className="auth-form-label" htmlFor="academic-proof-input">
                  Tài liệu minh chứng học vị
                </label>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '3px 0 8px' }}>
                  Bằng cấp, quyết định công nhận học hàm/học vị — hỗ trợ PDF, JPG, PNG tối đa 10MB
                </p>

                <input
                  ref={academicProofInputRef}
                  id="academic-proof-input"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={handleSelectAcademicProofFile}
                  style={{ display: 'none' }}
                />

                {user?.hasAcademicProof ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-light)',
                      backgroundColor: 'var(--bg-app)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '8px',
                          backgroundColor: isProofPdf ? 'var(--danger-bg)' : 'var(--primary-light)',
                          color: isProofPdf ? 'var(--danger)' : 'var(--primary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {isProofPdf ? <FileText size={18} /> : <ImageIcon size={18} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '13.5px',
                            fontWeight: 600,
                            color: 'var(--text-main)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={user.academicProofFileName || 'Minh chứng học vị'}
                        >
                          {user.academicProofFileName || 'Minh chứng học vị'}
                        </div>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            color: 'var(--success)',
                            marginTop: '2px',
                          }}
                        >
                          <CheckCircle2 size={12} />
                          <span>Đã tải lên</span>
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={viewingProof || uploadingProof || deletingProof}
                        onClick={() => void handleViewAcademicProof()}
                      >
                        <Eye size={13} />
                        <span>{viewingProof ? 'Đang mở...' : 'Xem'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={uploadingProof || deletingProof}
                        onClick={() => academicProofInputRef.current?.click()}
                      >
                        <Upload size={13} />
                        <span>{uploadingProof ? 'Đang tải...' : 'Thay đổi'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={uploadingProof || deletingProof}
                        onClick={() => setConfirmDeleteProofOpen(true)}
                        style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
                      >
                        <Trash2 size={13} />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      padding: '14px 16px',
                      borderRadius: '10px',
                      border: '1.5px dashed var(--border-light)',
                      backgroundColor: 'var(--bg-app)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-secondary)' }}>
                      <Upload size={18} color="var(--text-muted)" />
                      <span style={{ fontSize: '13px' }}>
                        Chưa có tài liệu minh chứng học vị được tải lên
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={uploadingProof}
                      onClick={() => academicProofInputRef.current?.click()}
                    >
                      <Upload size={13} />
                      <span>{uploadingProof ? 'Đang tải lên...' : 'Chọn tệp minh chứng'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label" htmlFor="profile-orcid">
                    ORCID
                  </label>
                  <input
                    id="profile-orcid"
                    type="text"
                    className="enterprise-input w-full p-2.5 mt-1 font-mono-code"
                    placeholder="0000-0000-0000-0000"
                    value={orcid}
                    onChange={(e) => setOrcid(e.target.value)}
                  />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="profile-url">
                    Trang cá nhân / Google Scholar
                  </label>
                  <input
                    id="profile-url"
                    type="url"
                    className="enterprise-input w-full p-2.5 mt-1"
                    placeholder="https://..."
                    value={profileUrl}
                    onChange={(e) => setProfileUrl(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="profile-fields">
                  Lĩnh vực nghiên cứu
                </label>
                <input
                  id="profile-fields"
                  type="text"
                  className="enterprise-input w-full p-2.5 mt-1"
                  placeholder="AI, Machine Learning, Computer Vision..."
                  value={researchFields}
                  onChange={(e) => setResearchFields(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '6px' }}>
                <button type="submit" disabled={savingProfile} className="btn btn-primary">
                  <Save size={15} />
                  <span>{savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                </button>
              </div>
            </section>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDeleteProofOpen}
        title="Xóa tài liệu minh chứng học vị"
        message={`Bạn có chắc muốn xóa tài liệu "${user?.academicProofFileName ?? 'minh chứng học vị'}" khỏi hồ sơ cá nhân?`}
        confirmLabel="Xóa tài liệu"
        variant="danger"
        loading={deletingProof}
        onConfirm={() => void handleConfirmDeleteAcademicProof()}
        onCancel={() => setConfirmDeleteProofOpen(false)}
      />
    </div>
  )
}
