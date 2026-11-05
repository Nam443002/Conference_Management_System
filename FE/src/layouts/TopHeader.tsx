import React from 'react'
import { Search } from 'lucide-react'
import { mockCurrentUser } from '../mock/conferenceData'

interface TopHeaderProps {
  title?: string
  subtitle?: string
  showSearch?: boolean
  searchPlaceholder?: string
  onSearch?: (query: string) => void
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  title,
  subtitle,
  showSearch = true,
  searchPlaceholder = 'Tìm kiếm bài báo, tác giả...',
  onSearch,
}) => {
  return (
    <header className="top-header">
      <div className="header-title-box">
        {title && <h1 className="header-title">{title}</h1>}
        {subtitle && <p className="header-subtitle">{subtitle}</p>}
      </div>

      <div className="header-right">
        {showSearch && (
          <div className="search-input-box">
            <Search size={16} />
            <input
              type="text"
              placeholder={searchPlaceholder}
              className="search-input"
              onChange={(e) => onSearch && onSearch(e.target.value)}
            />
          </div>
        )}

        <div className="header-user-profile">
          <div className="header-user-text">
            <span className="header-user-name">{mockCurrentUser.name}</span>
            <span className="header-user-title">{mockCurrentUser.title}</span>
          </div>
          <img
            src={mockCurrentUser.avatar}
            alt={mockCurrentUser.name}
            className="header-user-avatar"
          />
        </div>
      </div>
    </header>
  )
}
