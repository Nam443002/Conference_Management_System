import React, { useCallback, useEffect, useState } from 'react'
import { KeyRound, Save, User as UserIcon } from 'lucide-react'
import { authApi } from '../api/authApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getApiErrorMessage } from '../types/apiResponse'

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth()
  const toast = useToast()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [organization, setOrganization] = useState(user?.organization ?? '')
  const [country, setCountry] = useState(user?.country ?? 'Vietnam')
  const [academicTitle, setAcademicTitle] = useState(user?.academicTitle ?? '')
  const [department, setDepartment] = useState(user?.department ?? '')
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '')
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const updated = await authApi.updateProfile({
        fullName: fullName.trim(),
        organization: organization.trim(),
        country: country.trim(),
        academicTitle: academicTitle.trim() || undefined,
        department: department.trim() || undefined,
        phoneNumber: phoneNumber.trim() || undefined,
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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast.warning('Mật khẩu mới phải có ít nhất 8 ký tự.')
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
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Hồ sơ cá nhân &amp; Bảo mật</h1>
          <p className="view-sub-text">
            Quản lý thông tin học thuật, đơn vị công tác và mật khẩu tài khoản
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {(user?.roles ?? []).map((role) => (
            <span key={role} className="badge badge-blue">
              {role}
            </span>
          ))}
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
        <div className="paper-detail-grid">
          <form onSubmit={handleSaveProfile} className="card space-y-4">
            <div className="card-header">
              <h2 className="card-title">
                <UserIcon size={17} color="#2563EB" />
                <span>Thông tin cá nhân &amp; học thuật</span>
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
                  Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  disabled
                  className="enterprise-input w-full p-2.5 mt-1 bg-slate-50 text-slate-500"
                  value={user?.email ?? ''}
                />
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
              <div>
                <label className="auth-form-label" htmlFor="profile-country">
                  Quốc gia *
                </label>
                <input
                  id="profile-country"
                  type="text"
                  required
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                />
              </div>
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
              <div>
                <label className="auth-form-label" htmlFor="profile-phone">
                  Số điện thoại
                </label>
                <input
                  id="profile-phone"
                  type="text"
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>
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

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={savingProfile} className="btn btn-primary">
                <Save size={15} />
                <span>{savingProfile ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}</span>
              </button>
            </div>
          </form>

          <form onSubmit={handleChangePassword} className="card space-y-4">
            <div className="card-header">
              <h2 className="card-title">
                <KeyRound size={17} color="#2563EB" />
                <span>Đổi mật khẩu</span>
              </h2>
            </div>

            <div>
              <label className="auth-form-label" htmlFor="cp-current">
                Mật khẩu hiện tại *
              </label>
              <input
                id="cp-current"
                type="password"
                required
                className="enterprise-input w-full p-2.5 mt-1"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div>
              <label className="auth-form-label" htmlFor="cp-new">
                Mật khẩu mới *
              </label>
              <input
                id="cp-new"
                type="password"
                required
                className="enterprise-input w-full p-2.5 mt-1"
                placeholder="Tối thiểu 8 ký tự"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div>
              <label className="auth-form-label" htmlFor="cp-confirm">
                Xác nhận mật khẩu mới *
              </label>
              <input
                id="cp-confirm"
                type="password"
                required
                className="enterprise-input w-full p-2.5 mt-1"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={changingPassword} className="btn btn-primary">
                <KeyRound size={15} />
                <span>{changingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
