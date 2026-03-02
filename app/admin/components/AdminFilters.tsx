"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useCallback } from "react";
import Link from "next/link";

interface FilterOption {
  value: string;
  label: string;
}

interface FilterConfig {
  name: string;
  label: string;
  options: FilterOption[];
  width?: number;
}

interface AdminFiltersProps {
  basePath: string;
  filters: FilterConfig[];
  searchPlaceholder?: string;
  showSearch?: boolean;
}

export default function AdminFilters({
  basePath,
  filters,
  searchPlaceholder = "搜索邮箱或姓名...",
  showSearch = true,
}: AdminFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [filterValues, setFilterValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    filters.forEach((f) => {
      initial[f.name] = searchParams.get(f.name) || "all";
    });
    return initial;
  });

  const buildUrl = useCallback(
    (overrides: Record<string, string> = {}) => {
      const params = new URLSearchParams();

      // 添加搜索词
      const searchValue = overrides.search !== undefined ? overrides.search : search;
      if (searchValue) {
        params.set("search", searchValue);
      }

      // 添加所有筛选值
      filters.forEach((f) => {
        const value = overrides[f.name] !== undefined ? overrides[f.name] : filterValues[f.name];
        if (value && value !== "all") {
          params.set(f.name, value);
        }
      });

      // 保留其他参数（如 type）
      searchParams.forEach((value, key) => {
        if (!params.has(key) && key !== "page" && !filters.some((f) => f.name === key) && key !== "search") {
          params.set(key, value);
        }
      });

      const queryString = params.toString();
      return queryString ? `${basePath}?${queryString}` : basePath;
    },
    [basePath, filters, filterValues, search, searchParams]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildUrl());
  };

  const handleFilterChange = (name: string, value: string) => {
    setFilterValues((prev) => ({ ...prev, [name]: value }));
  };

  const hasActiveFilters =
    search ||
    filters.some((f) => filterValues[f.name] !== "all");

  return (
    <div className="admin-card" style={{ marginBottom: 24 }}>
      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          gap: 16,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        {/* 搜索框 */}
        {showSearch && (
          <div className="admin-search" style={{ flex: 1, minWidth: 250 }}>
            <span className="admin-search-icon">&#128269;</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="admin-input"
              style={{ paddingLeft: 44 }}
            />
          </div>
        )}

        {/* 筛选下拉框 */}
        {filters.map((filter) => (
          <select
            key={filter.name}
            value={filterValues[filter.name]}
            onChange={(e) => handleFilterChange(filter.name, e.target.value)}
            className="admin-select"
            style={{ width: filter.width || 150 }}
          >
            {filter.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}

        <button type="submit" className="btn-secondary">
          筛选
        </button>

        {hasActiveFilters && (
          <Link
            href={basePath + (searchParams.get("type") ? `?type=${searchParams.get("type")}` : "")}
            className="btn-secondary"
            style={{ textDecoration: "none" }}
          >
            重置
          </Link>
        )}
      </form>
    </div>
  );
}
