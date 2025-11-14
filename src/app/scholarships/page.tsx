"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { db } from "@/firebase/firebase";
import { collection, onSnapshot, query } from "firebase/firestore";

type Scholarship = {
  id: string;
  title: string;
  provider?: string;
  amount?: string;
  deadline?: string;
  description?: string;
  eligibility?: string;
  applicationLink?: string;
  courses: string[];
  categories: string[];
  levels: string[];
  states: string[];
  country?: string;
  benefits: string[];
  documents: string[];
  rawData: Record<string, any>;
};

type Filters = {
  search: string;
  state: string;
  course: string;
  level: string;
  provider: string;
};

const defaultFilters: Filters = {
  search: "",
  state: "",
  course: "",
  level: "",
  provider: "",
};

const normalize = (value?: string) =>
  value?.toString().toLowerCase().trim() || "";

const splitToArray = (value: any): string[] => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => item?.toString().trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/[,|]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [value.toString().trim()].filter(Boolean);
};

const mapDocToScholarship = (doc: any): Scholarship => {
  const data = doc.data();
  return {
    id: doc.id,
    title:
      data.title ||
      data.name ||
      data.scholarshipName ||
      "Scholarship Program",
    provider:
      data.provider || data.organisation || data.organization || data.university,
    amount: data.amount || data.scholarshipAmount || data.amountText,
    deadline: data.deadline || data.lastDate || data.applicationDeadline,
    description: data.description || data.summary,
    eligibility: data.eligibility || data.criteria,
    applicationLink: data.applicationLink || data.applyUrl || data.url,
    courses: splitToArray(
      data.courses || data.course || data.eligibleCourses || data.courseName
    ),
    categories: splitToArray(data.categories || data.category),
    levels: splitToArray(
      data.academicLevels || data.academicLevel || data.level || data.levels
    ),
    states: splitToArray(data.states || data.state),
    country: data.country || data.region || data.location,
    benefits: splitToArray(data.benefits),
    documents: splitToArray(data.documents),
    rawData: data,
  };
};

const generateSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const formatAmount = (value?: string) => {
  if (!value) return "Not disclosed";
  const numeric = Number(value);
  if (!isNaN(numeric) && numeric > 0) {
    return numeric.toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    });
  }
  return value;
};

const formatDeadline = (value?: string) => {
  if (!value) return "Not announced";
  const timestamp = Date.parse(value);
  if (!Number.isNaN(timestamp)) {
    return new Date(timestamp).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  return value;
};

export default function ScholarshipsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Filters>(defaultFilters);

  useEffect(() => {
    const q = query(collection(db, "scholarships"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map(mapDocToScholarship);
        setScholarships(list);
        setLoading(false);
      },
      (error) => {
        console.error("Error loading scholarships:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const stateOptions = useMemo(() => {
    const set = new Set<string>();
    scholarships.forEach((scholarship) => {
      scholarship.states.forEach((state) => set.add(state));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scholarships]);

  const courseOptions = useMemo(() => {
    const set = new Set<string>();
    scholarships.forEach((scholarship) => {
      scholarship.courses.forEach((course) => set.add(course));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scholarships]);

  const levelOptions = useMemo(() => {
    const set = new Set<string>();
    scholarships.forEach((scholarship) => {
      scholarship.levels.forEach((level) => set.add(level));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scholarships]);

  const providerOptions = useMemo(() => {
    const set = new Set<string>();
    scholarships.forEach((scholarship) => {
      if (scholarship.provider) set.add(scholarship.provider);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scholarships]);

  const filteredScholarships = useMemo(() => {
    return scholarships.filter((scholarship) => {
      const matchesSearch =
        !filters.search ||
        normalize(scholarship.title).includes(normalize(filters.search)) ||
        normalize(scholarship.provider).includes(normalize(filters.search)) ||
        normalize(scholarship.description).includes(normalize(filters.search)) ||
        scholarship.courses.some((course) =>
          normalize(course).includes(normalize(filters.search))
        );

      const matchesState =
        !filters.state ||
        scholarship.states.some((state) =>
          normalize(state).includes(normalize(filters.state))
        );

      const matchesCourse =
        !filters.course ||
        scholarship.courses.some((course) =>
          normalize(course).includes(normalize(filters.course))
        );

      const matchesLevel =
        !filters.level ||
        scholarship.levels.some((level) =>
          normalize(level).includes(normalize(filters.level))
        );

      const matchesProvider =
        !filters.provider ||
        normalize(scholarship.provider).includes(normalize(filters.provider));

      return (
        matchesSearch &&
        matchesState &&
        matchesCourse &&
        matchesLevel &&
        matchesProvider
      );
    });
  }, [scholarships, filters]);

  const handleFilterChange = (key: keyof Filters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
  };

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div className="container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="text-sm mb-6 text-gray-500">
          <Link href="/" className="hover:underline text-red-700">
            Home
          </Link>{" "}
          / <span>Scholarships</span>
        </nav>

        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            List of Scholarship - 2025
          </h1>
          <p className="text-gray-600">
            There are various recognised Boards and Councils in India that are
            responsible for regulating and overseeing different aspects of
            education in the country.
          </p>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Filters Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border p-4 sticky top-4">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-800">Filters</h2>
                <button
                  onClick={resetFilters}
                  className="text-sm text-red-700 hover:underline"
                >
                  Reset
                </button>
              </div>

              {/* Search */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Search
                </label>
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => handleFilterChange("search", e.target.value)}
                  placeholder="Search scholarships..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-red-700"
                />
              </div>

              {/* State Filter */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  State
                </label>
                <select
                  value={filters.state}
                  onChange={(e) => handleFilterChange("state", e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-red-700"
                >
                  <option value="">All States</option>
                  {stateOptions.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </div>

              {/* Course Filter */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Course
                </label>
                <select
                  value={filters.course}
                  onChange={(e) => handleFilterChange("course", e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-red-700"
                >
                  <option value="">All Courses</option>
                  {courseOptions.map((course) => (
                    <option key={course} value={course}>
                      {course}
                    </option>
                  ))}
                </select>
              </div>

              {/* Level Filter */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Level
                </label>
                <select
                  value={filters.level}
                  onChange={(e) => handleFilterChange("level", e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-red-700"
                >
                  <option value="">All Levels</option>
                  {levelOptions.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </div>

              {/* Provider Filter */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Provider
                </label>
                <select
                  value={filters.provider}
                  onChange={(e) =>
                    handleFilterChange("provider", e.target.value)
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-red-700"
                >
                  <option value="">All Providers</option>
                  {providerOptions.map((provider) => (
                    <option key={provider} value={provider}>
                      {provider}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Scholarships List */}
          <div className="lg:col-span-3">
            {loading ? (
              <div className="flex justify-center items-center py-20">
                <div className="w-10 h-10 border-4 border-red-700 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : filteredScholarships.length === 0 ? (
              <div className="bg-white rounded-lg shadow-sm border p-8 text-center">
                <p className="text-gray-600">
                  No scholarships found matching your filters.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-4 text-sm text-gray-600">
                  Showing {filteredScholarships.length} of {scholarships.length}{" "}
                  scholarships
                </div>
                <div className="grid gap-4">
                  {filteredScholarships.map((scholarship) => (
                    <div
                      key={scholarship.id}
                      className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition"
                    >
                      <div className="flex flex-col md:flex-row md:items-start gap-4">
                        {/* Scholarship Info */}
                        <div className="flex-1">
                          <h3 className="text-xl font-semibold text-gray-900 mb-2">
                            {scholarship.title}
                          </h3>
                          {scholarship.provider && (
                            <p className="text-sm text-gray-600 mb-3">
                              <span className="font-medium">Provider:</span>{" "}
                              {scholarship.provider}
                            </p>
                          )}
                          {scholarship.description && (
                            <p className="text-sm text-gray-700 mb-3 line-clamp-2">
                              {scholarship.description}
                            </p>
                          )}

                          {/* Tags */}
                          <div className="flex flex-wrap gap-2 mb-3">
                            {scholarship.courses.slice(0, 3).map((course, idx) => (
                              <span
                                key={idx}
                                className="px-3 py-1 bg-red-50 text-red-700 rounded-full text-xs font-medium"
                              >
                                {course}
                              </span>
                            ))}
                            {scholarship.levels.length > 0 && (
                              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
                                {scholarship.levels[0]}
                              </span>
                            )}
                          </div>

                          {/* Details Grid */}
                          <div className="grid sm:grid-cols-2 gap-4 mt-4">
                            <div>
                              <p className="text-xs text-gray-500 mb-1">Amount</p>
                              <p className="text-sm font-semibold text-gray-900">
                                {formatAmount(scholarship.amount)}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-500 mb-1">Deadline</p>
                              <p className="text-sm font-semibold text-gray-900">
                                {formatDeadline(scholarship.deadline)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col gap-2 md:min-w-[140px]">
                          <Link
                            href={`/scholarships/${generateSlug(scholarship.title)}`}
                            className="w-full bg-red-700 text-white px-4 py-2 rounded-lg hover:bg-red-800 transition text-center text-sm font-medium"
                          >
                            More Details
                          </Link>
                          {scholarship.applicationLink && (
                            <a
                              href={scholarship.applicationLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full border border-red-700 text-red-700 px-4 py-2 rounded-lg hover:bg-red-50 transition text-center text-sm font-medium"
                            >
                              Apply Now
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <Footer />
    </main>
  );
}
