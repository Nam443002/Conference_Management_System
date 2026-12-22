import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eye,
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
import { DetailSkeleton } from '../components/ui/LoadingSkeleton'
import { PasswordInput } from '../components/ui/PasswordInput'
import { FieldError } from '../components/ui/FieldError'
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
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateConfirmPassword,
  validateFile,
  validateLength,
  validateOrcid,
  validatePhone,
  validateRequired,
  validateStrongPassword,
  validateUrl,
} from '../utils/validation'

const ALLOWED_AVATAR_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const ALLOWED_AVATAR_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp']
const ALLOWED_PROOF_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']
const ALLOWED_PROOF_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']

type ProfileFieldErrors = {
  fullName?: string | null
  country?: string | null
  phoneNumber?: string | null
  organization?: string | null
  academicTitle?: string | null
  department?: string | null
  orcid?: string | null
  profileUrl?: string | null
  researchFields?: string | null
}

type PasswordFieldErrors = {
  currentPassword?: string | null
  newPassword?: string | null
  confirmNewPassword?: string | null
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
        className="profile-avatar-img"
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
  const [profileErrors, setProfileErrors] = useState<ProfileFieldErrors>({})
  const [passwordErrors, setPasswordErrors] = useState<PasswordFieldErrors>({})
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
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
      setProfileErrors({})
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
        if (profileErrors.phoneNumber) {
          setProfileErrors((prev) => ({
            ...prev,
            phoneNumber: validatePhone(updatedPhone),
          }))
        }
      }
    }
    if (profileErrors.country) {
      setProfileErrors((prev) => ({
        ...prev,
        country: validateRequired(nextCountry, 'quốc gia'),
      }))
    }
  }

  const handleSelectAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const fileErr = validateFile(file, {
      label: 'Ảnh đại diện',
      allowedExtensions: ALLOWED_AVATAR_EXTENSIONS,
      allowedMimeTypes: ALLOWED_AVATAR_MIME_TYPES,
      maxBytes: BE_LIMITS.MAX_AVATAR_BYTES,
    })
    if (fileErr) {
      setAvatarError(fileErr)
      toast.error(fileErr)
      return
    }
    setAvatarError(null)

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

    const fileErr = validateFile(file, {
      label: 'Tài liệu minh chứng học vị',
      allowedExtensions: ALLOWED_PROOF_EXTENSIONS,
      allowedMimeTypes: ALLOWED_PROOF_MIME_TYPES,
      maxBytes: BE_LIMITS.MAX_ACADEMIC_PROOF_BYTES,
    })
    if (fileErr) {
      setProofError(fileErr)
      toast.error(fileErr)
      return
    }
    setProofError(null)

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

  const validateProfileField = (
    field: keyof ProfileFieldErrors,
    overrideVal?: string,
  ): string | null => {
    switch (field) {
      case 'fullName': {
        const val = overrideVal ?? fullName
        return (
          validateRequired(val, 'họ và tên') ??
          validateLength(val, 'Họ và tên', { max: BE_LIMITS.FULL_NAME_MAX })
        )
      }
      case 'country': {
        const val = overrideVal ?? country
        return (
          validateRequired(val, 'quốc gia') ??
          validateLength(val, 'Quốc gia', { max: BE_LIMITS.COUNTRY_MAX })
        )
      }
      case 'phoneNumber':
        return validatePhone(overrideVal ?? phoneNumber)
      case 'organization': {
        const val = overrideVal ?? organization
        return (
          validateRequired(val, 'đơn vị công tác') ??
          validateLength(val, 'Đơn vị công tác', { max: BE_LIMITS.ORGANIZATION_MAX })
        )
      }
      case 'academicTitle':
        return validateLength(overrideVal ?? academicTitle, 'Học hàm / Học vị', {
          max: BE_LIMITS.ACADEMIC_TITLE_MAX,
        })
      case 'department':
        return validateLength(overrideVal ?? department, 'Khoa / Phòng ban', {
          max: BE_LIMITS.DEPARTMENT_MAX,
        })
      case 'orcid':
        return validateOrcid(overrideVal ?? orcid)
      case 'profileUrl':
        return validateUrl(overrideVal ?? profileUrl, 'Trang cá nhân', BE_LIMITS.PROFILE_URL_MAX)
      case 'researchFields':
        return validateLength(overrideVal ?? researchFields, 'Lĩnh vực nghiên cứu', {
          max: BE_LIMITS.RESEARCH_FIELDS_MAX,
        })
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()

    const nextErrors: ProfileFieldErrors = {
      fullName: validateProfileField('fullName'),
      country: validateProfileField('country'),
      phoneNumber: validateProfileField('phoneNumber'),
      organization: validateProfileField('organization'),
      academicTitle: validateProfileField('academicTitle'),
      department: validateProfileField('department'),
      orcid: validateProfileField('orcid'),
      profileUrl: validateProfileField('profileUrl'),
      researchFields: validateProfileField('researchFields'),
    }
    setProfileErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'fullName', id: 'profile-fullname' },
        { field: 'country', id: 'profile-country' },
        { field: 'phoneNumber', id: 'profile-phone' },
        { field: 'organization', id: 'profile-org' },
        { field: 'academicTitle', id: 'profile-title' },
        { field: 'department', id: 'profile-dept' },
        { field: 'orcid', id: 'profile-orcid' },
        { field: 'profileUrl', id: 'profile-url' },
        { field: 'researchFields', id: 'profile-fields' },
      ])
      return
    }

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
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setProfileErrors((prev) => ({ ...prev, ...serverErrors }))
      }
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingProfile(false)
    }
  }

  const isNewPasswordStrong = isStrongPassword(newPassword)
  const passwordsMatch =
    confirmNewPassword.length > 0 && newPassword === confirmNewPassword
  const canSubmitPassword =
    currentPassword.length > 0 &&
    isNewPasswordStrong &&
    newPassword !== currentPassword &&
    passwordsMatch

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: PasswordFieldErrors = {
      currentPassword: validateRequired(currentPassword, 'mật khẩu hiện tại'),
      newPassword: validateStrongPassword(newPassword, currentPassword),
      confirmNewPassword: validateConfirmPassword(newPassword, confirmNewPassword),
    }
    setPasswordErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'currentPassword', id: 'cp-current' },
        { field: 'newPassword', id: 'cp-new' },
        { field: 'confirmNewPassword', id: 'cp-confirm' },
      ])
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
      setPasswordErrors({})
    } catch (err) {
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setPasswordErrors((prev) => ({ ...prev, ...serverErrors }))
      }
      toast.error(getApiErrorMessage(err))
    } finally {
      setChangingPassword(false)
    }
  }

  const displayedAvatarSrc = avatarPreviewUrl || user?.avatarUrl
  const isVerified = user?.status === 1 || Boolean(user?.emailVerifiedAt)
  const summarySubtitle = [academicTitle.trim(), organization.trim()].filter(Boolean).join(' · ')
  const isProofPdf = (user?.academicProofFileName ?? '').toLowerCase().endsWith('.pdf')

  if (loading) {
    return <DetailSkeleton />
  }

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

      {loadError ? (
        <div className="card">
          <ErrorStateBlock message={loadError} onRetry={handleRetry} />
        </div>
      ) : (
        <div className="profile-layout-grid">
          {/* CỘT TRÁI */}
          <div className="profile-stack">
            {/* Box 1 — Ảnh đại diện */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <Camera size={17} className="icon-primary" aria-hidden="true" />
                  <span>Ảnh đại diện</span>
                </h2>
              </div>

              <div className="profile-avatar-section">
                <div className="profile-avatar-frame">
                  <div className="profile-avatar-circle">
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
                    className="profile-avatar-camera-btn"
                  >
                    <Camera size={15} aria-hidden="true" />
                  </button>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSelectAvatarFile}
                    className="hidden-file-input"
                  />
                </div>

                <div className="profile-avatar-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={uploadingAvatar || deletingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <Camera size={14} aria-hidden="true" />
                    <span>{uploadingAvatar ? 'Đang tải lên...' : 'Đổi ảnh đại diện'}</span>
                  </button>

                  {user?.avatarUrl && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm btn-danger-outline"
                      disabled={uploadingAvatar || deletingAvatar}
                      onClick={handleDeleteAvatar}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>{deletingAvatar ? 'Đang xóa...' : 'Xóa ảnh'}</span>
                    </button>
                  )}
                </div>

                <p className="profile-avatar-hint">Hỗ trợ JPG, PNG, WEBP · Tối đa 5MB</p>
                <FieldError id="profile-avatar-error" error={avatarError} />
              </div>

              {/* Account Summary */}
              <div className="profile-summary-block">
                <div>
                  <div className="profile-summary-name">
                    {fullName.trim() || user?.fullName || 'Người dùng'}
                  </div>
                  {summarySubtitle && (
                    <div className="profile-summary-row">
                      <Building2 size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
                      <span>{summarySubtitle}</span>
                    </div>
                  )}
                </div>

                <div className="profile-summary-row">
                  <Mail size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>{user?.email}</span>
                </div>

                <div className="profile-summary-meta">
                  <span className={isVerified ? 'badge badge-green' : 'badge badge-amber'}>
                    <CheckCircle2 size={13} aria-hidden="true" />
                    <span>{isVerified ? 'Đã xác minh' : 'Chờ xác minh'}</span>
                  </span>

                  <span className="profile-summary-time" title="Thời gian đăng nhập gần nhất">
                    <Clock size={13} aria-hidden="true" />
                    <span>{formatDateTimeVi(user?.lastLoginAt)}</span>
                  </span>
                </div>
              </div>
            </section>

            {/* Box 2 — Giao diện hiển thị */}
            <section className="card">
              <div className="card-header" style={{ marginBottom: '10px' }}>
                <h2 className="card-title">
                  <Palette size={17} className="icon-primary" aria-hidden="true" />
                  <span>Giao diện hiển thị</span>
                </h2>
              </div>

              <p className="profile-theme-desc">
                Tùy chỉnh chế độ màu hiển thị trên toàn hệ thống
              </p>

              <div className="profile-theme-grid">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`profile-theme-option ${theme === 'light' ? 'profile-theme-option--active' : ''}`}
                >
                  <div className="profile-theme-preview profile-theme-preview--light" aria-hidden="true">
                    <div className="profile-theme-preview-bar">
                      <span className="profile-theme-preview-dot" style={{ backgroundColor: '#2563EB' }} />
                      <span className="profile-theme-preview-line" style={{ backgroundColor: '#CBD5E1' }} />
                    </div>
                    <div className="profile-theme-preview-card">
                      <span className="profile-theme-preview-line" style={{ width: '72%', backgroundColor: '#334155', flex: 'none' }} />
                      <span className="profile-theme-preview-line" style={{ width: '48%', height: '3.5px', backgroundColor: '#94A3B8', flex: 'none' }} />
                    </div>
                  </div>

                  <div className="profile-theme-footer">
                    <span className="profile-theme-label">
                      <Sun size={14} aria-hidden="true" />
                      <span>Sáng</span>
                    </span>
                    {theme === 'light' && (
                      <span className="profile-theme-check" aria-hidden="true">
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`profile-theme-option ${theme === 'dark' ? 'profile-theme-option--active' : ''}`}
                >
                  <div className="profile-theme-preview profile-theme-preview--dark" aria-hidden="true">
                    <div className="profile-theme-preview-bar">
                      <span className="profile-theme-preview-dot" style={{ backgroundColor: '#3B82F6' }} />
                      <span className="profile-theme-preview-line" style={{ backgroundColor: '#334155' }} />
                    </div>
                    <div className="profile-theme-preview-card">
                      <span className="profile-theme-preview-line" style={{ width: '72%', backgroundColor: '#E2E8F0', flex: 'none' }} />
                      <span className="profile-theme-preview-line" style={{ width: '48%', height: '3.5px', backgroundColor: '#64748B', flex: 'none' }} />
                    </div>
                  </div>

                  <div className="profile-theme-footer">
                    <span className="profile-theme-label">
                      <Moon size={14} aria-hidden="true" />
                      <span>Tối</span>
                    </span>
                    {theme === 'dark' && (
                      <span className="profile-theme-check" aria-hidden="true">
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>
              </div>
            </section>

            {/* Box 3 — Bảo mật & Đổi mật khẩu */}
            <form onSubmit={handleChangePassword} noValidate className="card space-y-4">
              <div className="card-header">
                <h2 className="card-title">
                  <ShieldCheck size={17} className="icon-primary" aria-hidden="true" />
                  <span>Bảo mật &amp; Đổi mật khẩu</span>
                </h2>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cp-current">
                  Mật khẩu hiện tại *
                </label>
                <PasswordInput
                  id="cp-current"
                  wrapperClassName="profile-password-wrap"
                  required
                  autoComplete="current-password"
                  aria-invalid={Boolean(passwordErrors.currentPassword)}
                  aria-describedby={
                    passwordErrors.currentPassword ? 'cp-current-error' : undefined
                  }
                  className={`enterprise-input w-full p-2.5 ${passwordErrors.currentPassword ? 'input-invalid' : ''}`.trim()}
                  showLabel="Hiện mật khẩu hiện tại"
                  hideLabel="Ẩn mật khẩu hiện tại"
                  value={currentPassword}
                  onChange={(e) => {
                    const val = e.target.value
                    setCurrentPassword(val)
                    if (passwordErrors.currentPassword) {
                      setPasswordErrors((prev) => ({
                        ...prev,
                        currentPassword: validateRequired(val, 'mật khẩu hiện tại'),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setPasswordErrors((prev) => ({
                      ...prev,
                      currentPassword: validateRequired(currentPassword, 'mật khẩu hiện tại'),
                    }))
                  }
                />
                <FieldError id="cp-current-error" error={passwordErrors.currentPassword} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cp-new">
                  Mật khẩu mới *
                </label>
                <PasswordInput
                  id="cp-new"
                  wrapperClassName="profile-password-wrap"
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(passwordErrors.newPassword)}
                  aria-describedby={passwordErrors.newPassword ? 'cp-new-error' : undefined}
                  className={`enterprise-input w-full p-2.5 ${passwordErrors.newPassword ? 'input-invalid' : ''}`.trim()}
                  showLabel="Hiện mật khẩu mới"
                  hideLabel="Ẩn mật khẩu mới"
                  value={newPassword}
                  onChange={(e) => {
                    const val = e.target.value
                    setNewPassword(val)
                    setPasswordErrors((prev) => ({
                      ...prev,
                      newPassword:
                        prev.newPassword || (val && val === currentPassword)
                          ? validateStrongPassword(val, currentPassword)
                          : prev.newPassword,
                      confirmNewPassword:
                        prev.confirmNewPassword || confirmNewPassword.length > 0
                          ? validateConfirmPassword(val, confirmNewPassword)
                          : prev.confirmNewPassword,
                    }))
                  }}
                  onBlur={() =>
                    setPasswordErrors((prev) => ({
                      ...prev,
                      newPassword: validateStrongPassword(newPassword, currentPassword),
                    }))
                  }
                />
                <FieldError id="cp-new-error" error={passwordErrors.newPassword} />
                <PasswordStrengthIndicator password={newPassword} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cp-confirm">
                  Xác nhận mật khẩu mới *
                </label>
                <PasswordInput
                  id="cp-confirm"
                  wrapperClassName="profile-password-wrap"
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(passwordErrors.confirmNewPassword)}
                  aria-describedby={
                    passwordErrors.confirmNewPassword ? 'cp-confirm-error' : undefined
                  }
                  className={`enterprise-input w-full p-2.5 ${passwordErrors.confirmNewPassword ? 'input-invalid' : ''}`.trim()}
                  showLabel="Hiện xác nhận mật khẩu mới"
                  hideLabel="Ẩn xác nhận mật khẩu mới"
                  value={confirmNewPassword}
                  onChange={(e) => {
                    const val = e.target.value
                    setConfirmNewPassword(val)
                    if (passwordErrors.confirmNewPassword || val.length > 0) {
                      setPasswordErrors((prev) => ({
                        ...prev,
                        confirmNewPassword: validateConfirmPassword(newPassword, val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setPasswordErrors((prev) => ({
                      ...prev,
                      confirmNewPassword: validateConfirmPassword(newPassword, confirmNewPassword),
                    }))
                  }
                />
                <FieldError id="cp-confirm-error" error={passwordErrors.confirmNewPassword} />
              </div>

              <div className="profile-form-actions">
                <button
                  type="submit"
                  disabled={changingPassword || !canSubmitPassword}
                  className="btn btn-primary"
                >
                  <KeyRound size={15} aria-hidden="true" />
                  <span>{changingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* CỘT PHẢI: Box 3 & Box 4 trong cùng 1 form */}
          <form onSubmit={handleSaveProfile} noValidate className="profile-stack">
            {/* Box 3 — Thông tin tài khoản & Liên hệ */}
            <section className="card space-y-4">
              <div className="card-header">
                <h2 className="card-title">
                  <UserIcon size={17} className="icon-primary" aria-hidden="true" />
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
                    maxLength={BE_LIMITS.FULL_NAME_MAX}
                    aria-invalid={Boolean(profileErrors.fullName)}
                    aria-describedby={profileErrors.fullName ? 'profile-fullname-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${profileErrors.fullName ? 'input-invalid' : ''}`.trim()}
                    value={fullName}
                    onChange={(e) => {
                      const val = e.target.value
                      setFullName(val)
                      if (profileErrors.fullName) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          fullName: validateProfileField('fullName', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setProfileErrors((prev) => ({
                        ...prev,
                        fullName: validateProfileField('fullName'),
                      }))
                    }
                  />
                  <FieldError id="profile-fullname-error" error={profileErrors.fullName} />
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
                    className="enterprise-input w-full p-2.5 mt-1"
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
                    onBlur={() =>
                      setProfileErrors((prev) => ({
                        ...prev,
                        country: validateProfileField('country'),
                      }))
                    }
                    hasError={Boolean(profileErrors.country)}
                    ariaDescribedBy={profileErrors.country ? 'profile-country-error' : undefined}
                    required
                  />
                  <FieldError id="profile-country-error" error={profileErrors.country} />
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
                    hasError={Boolean(profileErrors.phoneNumber)}
                    ariaDescribedBy={
                      profileErrors.phoneNumber ? 'profile-phone-error' : undefined
                    }
                    onChange={(nextPhone) => {
                      setPhoneNumber(nextPhone)
                      if (profileErrors.phoneNumber) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          phoneNumber: validateProfileField('phoneNumber', nextPhone),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setProfileErrors((prev) => ({
                        ...prev,
                        phoneNumber: validateProfileField('phoneNumber'),
                      }))
                    }
                  />
                  <FieldError id="profile-phone-error" error={profileErrors.phoneNumber} />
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
                  maxLength={BE_LIMITS.ORGANIZATION_MAX}
                  aria-invalid={Boolean(profileErrors.organization)}
                  aria-describedby={profileErrors.organization ? 'profile-org-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${profileErrors.organization ? 'input-invalid' : ''}`.trim()}
                  value={organization}
                  onChange={(e) => {
                    const val = e.target.value
                    setOrganization(val)
                    if (profileErrors.organization) {
                      setProfileErrors((prev) => ({
                        ...prev,
                        organization: validateProfileField('organization', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setProfileErrors((prev) => ({
                      ...prev,
                      organization: validateProfileField('organization'),
                    }))
                  }
                />
                <FieldError id="profile-org-error" error={profileErrors.organization} />
              </div>
            </section>

            {/* Box 4 — Thông tin học thuật & Nghiên cứu */}
            <section className="card space-y-4">
              <div className="card-header">
                <h2 className="card-title">
                  <BookOpen size={17} className="icon-primary" aria-hidden="true" />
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
                    maxLength={BE_LIMITS.ACADEMIC_TITLE_MAX}
                    aria-invalid={Boolean(profileErrors.academicTitle)}
                    aria-describedby={profileErrors.academicTitle ? 'profile-title-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${profileErrors.academicTitle ? 'input-invalid' : ''}`.trim()}
                    placeholder="VD: TS., PGS.TS."
                    value={academicTitle}
                    onChange={(e) => {
                      const val = e.target.value
                      setAcademicTitle(val)
                      if (profileErrors.academicTitle) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          academicTitle: validateProfileField('academicTitle', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setProfileErrors((prev) => ({
                        ...prev,
                        academicTitle: validateProfileField('academicTitle'),
                      }))
                    }
                  />
                  <FieldError id="profile-title-error" error={profileErrors.academicTitle} />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="profile-dept">
                    Khoa / Phòng ban
                  </label>
                  <input
                    id="profile-dept"
                    type="text"
                    maxLength={BE_LIMITS.DEPARTMENT_MAX}
                    aria-invalid={Boolean(profileErrors.department)}
                    aria-describedby={profileErrors.department ? 'profile-dept-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${profileErrors.department ? 'input-invalid' : ''}`.trim()}
                    value={department}
                    onChange={(e) => {
                      const val = e.target.value
                      setDepartment(val)
                      if (profileErrors.department) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          department: validateProfileField('department', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setProfileErrors((prev) => ({
                        ...prev,
                        department: validateProfileField('department'),
                      }))
                    }
                  />
                  <FieldError id="profile-dept-error" error={profileErrors.department} />
                </div>
              </div>

              {/* Tài liệu minh chứng học vị */}
              <div>
                <label className="auth-form-label" htmlFor="academic-proof-input">
                  Tài liệu minh chứng học vị
                </label>
                <p className="profile-proof-hint">
                  Bằng cấp, quyết định công nhận học hàm/học vị — hỗ trợ PDF, JPG, PNG tối đa 10MB
                </p>

                <input
                  ref={academicProofInputRef}
                  id="academic-proof-input"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={handleSelectAcademicProofFile}
                  className="hidden-file-input"
                />

                {user?.hasAcademicProof ? (
                  <div className="profile-proof-card">
                    <div className="profile-proof-meta">
                      <div
                        className={`profile-proof-icon ${isProofPdf ? 'profile-proof-icon--pdf' : 'profile-proof-icon--image'}`}
                        aria-hidden="true"
                      >
                        {isProofPdf ? <FileText size={18} /> : <ImageIcon size={18} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          className="profile-proof-name"
                          title={user.academicProofFileName || 'Minh chứng học vị'}
                        >
                          {user.academicProofFileName || 'Minh chứng học vị'}
                        </div>
                        <span className="profile-proof-status">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          <span>Đã tải lên</span>
                        </span>
                      </div>
                    </div>

                    <div className="profile-proof-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={viewingProof || uploadingProof || deletingProof}
                        onClick={() => void handleViewAcademicProof()}
                      >
                        <Eye size={13} aria-hidden="true" />
                        <span>{viewingProof ? 'Đang mở...' : 'Xem'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={uploadingProof || deletingProof}
                        onClick={() => academicProofInputRef.current?.click()}
                      >
                        <Upload size={13} aria-hidden="true" />
                        <span>{uploadingProof ? 'Đang tải...' : 'Thay đổi'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm btn-danger-outline"
                        disabled={uploadingProof || deletingProof}
                        onClick={() => setConfirmDeleteProofOpen(true)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="profile-proof-empty">
                    <div className="profile-proof-empty-text">
                      <Upload size={18} aria-hidden="true" />
                      <span>Chưa có tài liệu minh chứng học vị được tải lên</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={uploadingProof}
                      onClick={() => academicProofInputRef.current?.click()}
                    >
                      <Upload size={13} aria-hidden="true" />
                      <span>{uploadingProof ? 'Đang tải lên...' : 'Chọn tệp minh chứng'}</span>
                    </button>
                  </div>
                )}
                <FieldError id="profile-proof-error" error={proofError} />
              </div>

              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label" htmlFor="profile-orcid">
                    ORCID
                  </label>
                  <input
                    id="profile-orcid"
                    type="text"
                    maxLength={BE_LIMITS.ORCID_MAX}
                    aria-invalid={Boolean(profileErrors.orcid)}
                    aria-describedby={profileErrors.orcid ? 'profile-orcid-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 font-mono-code ${profileErrors.orcid ? 'input-invalid' : ''}`.trim()}
                    placeholder="0000-0000-0000-0000"
                    value={orcid}
                    onChange={(e) => {
                      const val = e.target.value
                      setOrcid(val)
                      if (profileErrors.orcid) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          orcid: validateProfileField('orcid', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setProfileErrors((prev) => ({
                        ...prev,
                        orcid: validateProfileField('orcid'),
                      }))
                    }
                  />
                  <FieldError id="profile-orcid-error" error={profileErrors.orcid} />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="profile-url">
                    Trang cá nhân / Google Scholar
                  </label>
                  <input
                    id="profile-url"
                    type="url"
                    maxLength={BE_LIMITS.PROFILE_URL_MAX}
                    aria-invalid={Boolean(profileErrors.profileUrl)}
                    aria-describedby={profileErrors.profileUrl ? 'profile-url-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${profileErrors.profileUrl ? 'input-invalid' : ''}`.trim()}
                    placeholder="https://..."
                    value={profileUrl}
                    onChange={(e) => {
                      const val = e.target.value
                      setProfileUrl(val)
                      if (profileErrors.profileUrl) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          profileUrl: validateProfileField('profileUrl', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setProfileErrors((prev) => ({
                        ...prev,
                        profileUrl: validateProfileField('profileUrl'),
                      }))
                    }
                  />
                  <FieldError id="profile-url-error" error={profileErrors.profileUrl} />
                </div>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="profile-fields">
                  Lĩnh vực nghiên cứu
                </label>
                <input
                  id="profile-fields"
                  type="text"
                  maxLength={BE_LIMITS.RESEARCH_FIELDS_MAX}
                  aria-invalid={Boolean(profileErrors.researchFields)}
                  aria-describedby={
                    profileErrors.researchFields ? 'profile-fields-error' : undefined
                  }
                  className={`enterprise-input w-full p-2.5 mt-1 ${profileErrors.researchFields ? 'input-invalid' : ''}`.trim()}
                  placeholder="AI, Machine Learning, Computer Vision..."
                  value={researchFields}
                  onChange={(e) => {
                    const val = e.target.value
                    setResearchFields(val)
                    if (profileErrors.researchFields) {
                      setProfileErrors((prev) => ({
                        ...prev,
                        researchFields: validateProfileField('researchFields', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setProfileErrors((prev) => ({
                      ...prev,
                      researchFields: validateProfileField('researchFields'),
                    }))
                  }
                />
                <FieldError id="profile-fields-error" error={profileErrors.researchFields} />
              </div>

              <div className="profile-form-actions">
                <button type="submit" disabled={savingProfile} className="btn btn-primary">
                  <Save size={15} aria-hidden="true" />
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
