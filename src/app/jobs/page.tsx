"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { db } from "@/firebase/firebase";
import { collection, onSnapshot, query } from "firebase/firestore";

type Job = {
  id: string;
  title: string;
  company?: string;
  location?: string;
  city?: string;
  state?: string;
  country?: string;
  categories: string[];
  workType?: string;
  workMode?: string;
  salary?: string;
  experience?: string;
  applyBy?: string;
  description?: string;
  responsibilities: string[];
  requirements: string[];
  perks: string[];
  skills: string[];
  applyLink?: string;
  logoUrl?: string;
  rawData: Record<string, any>;
};

type Filters = {
  search: string;
  category: string;
  workMode: string;
  location: string;
  experience: string;
  company: string;
  country: string;
};

const defaultFilters: Filters = {
  search: "",
  category: "",
  workMode: "",
  location: "",
  experience: "",
  company: "",
  country: "",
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

const collectFromSources = (
  data: Record<string, any>,
  keys: string[]
): string[] => {
  const sources = [
    data,
    data?.location,
    data?.address,
    data?.meta,
    data?.details,
    data?.info,
  ].filter(Boolean);

  const values: string[] = [];
  sources.forEach((source) => {
    keys.forEach((key) => {
      if (source[key] !== undefined && source[key] !== null) {
        values.push(...splitToArray(source[key]));
      }
    });
  });
  return values;
};

const uniqueStrings = (values: string[]): string[] =>
  Array.from(new Set(values.filter(Boolean).map((value) => value.trim()))).filter(
    Boolean
  );

const safeId = (label: string) =>
  label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const generateSlug = (title: string): string =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const mapDocToJob = (doc: any): Job => {
  const data = doc.data();
  const title = data.title || data.role || data.position || "Job Opportunity";
  const company =
    data.company ||
    data.organisation ||
    data.organization ||
    data.employer ||
    data.firm;

  const city =
    data.city ||
    data.location?.city ||
    data.address?.city ||
    data?.meta?.city ||
    "";
  const state =
    data.state ||
    data.location?.state ||
    data.address?.state ||
    data?.meta?.state ||
    "";
  const country =
    data.country ||
    data.location?.country ||
    data.address?.country ||
    data?.meta?.country ||
    "";

  const location =
    data.locationText ||
    data.fullAddress ||
    [city, state || country].filter(Boolean).join(", ");

  const categories = uniqueStrings([
    ...splitToArray(data.categories || data.category),
    ...collectFromSources(data, ["domain", "function", "industry"]),
  ]);

  const workMode =
    data.mode ||
    data.workMode ||
    data.locationType ||
    data.workArrangement ||
    data.jobType;

  const experience =
    data.experience ||
    data.experienceLevel ||
    data.experienceRequired ||
    data.minExperience;

  const salary =
    data.salary ||
    data.salaryText ||
    data.pay ||
    (() => {
      const min = data.salaryMin || data.minSalary;
      const max = data.salaryMax || data.maxSalary;
      if (min && max) return `₹${min} - ₹${max}`;
      if (min) return `From ₹${min}`;
      if (max) return `Up to ₹${max}`;
      return undefined;
    })();

  return {
    id: doc.id,
    title,
    company,
    location,
    city,
    state,
    country,
    categories,
    workType: data.type || data.employmentType,
    workMode,
    salary,
    experience,
    applyBy: data.applyBy || data.deadline || data.lastDate || data.closesOn,
    description: data.description || data.summary,
    responsibilities: uniqueStrings([
      ...splitToArray(data.responsibilities),
      ...splitToArray(data.whatYouWillDo),
    ]),
    requirements: uniqueStrings([
      ...splitToArray(data.requirements),
      ...splitToArray(data.eligibility),
    ]),
    perks: uniqueStrings([
      ...splitToArray(data.perks),
      ...splitToArray(data.benefits),
    ]),
    skills: uniqueStrings([
      ...splitToArray(data.skills),
      ...splitToArray(data.keySkills),
      ...splitToArray(data.tools),
    ]),
    logoUrl: data.logoUrl || data.logo || data.imageUrl || data.image,
    applyLink: data.applyLink || data.applicationUrl || data.url,
    rawData: data,
  };
};

const formatDate = (value?: string) => {
  if (!value) return "Not specified";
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

const formatSalary = (value?: string) => {
  if (!value) return "Not disclosed";
  const numeric = Number(value);
  if (!Number.isNaN(numeric) && numeric > 0) {
    return numeric.toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    });
  }
  return value;
};

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [searchText, setSearchText] = useState("");
  const [locationSearch, setLocationSearch] = useState("");
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    experience: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const JOBS_PER_PAGE = 5;

  useEffect(() => {
    const q = query(collection(db, "jobs"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map(mapDocToJob);
        setJobs(list);
        setLoading(false);
      },
      (error) => {
        console.error("Error loading jobs:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((job) => job.categories.forEach((category) => set.add(category)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const workModeOptions = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((job) => {
      if (job.workMode) set.add(job.workMode);
      if (job.workType) set.add(job.workType);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((job) => {
      if (job.city) set.add(job.city);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const experienceOptions = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((job) => {
      if (job.experience) set.add(job.experience);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const companyOptions = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((job) => {
      if (job.company) set.add(job.company);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const countryOptions = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((job) => {
      if (job.country) set.add(job.country);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const matchesSearch =
        !filters.search ||
        normalize(job.title).includes(normalize(filters.search)) ||
        normalize(job.company).includes(normalize(filters.search)) ||
        job.skills.some((skill) =>
          normalize(skill).includes(normalize(filters.search))
        );
      const matchesCategory =
        !filters.category ||
        job.categories.some(
          (category) => normalize(category) === normalize(filters.category)
        );
      const matchesMode =
        !filters.workMode ||
        (job.workMode && normalize(job.workMode) === normalize(filters.workMode)) ||
        (job.workType && normalize(job.workType) === normalize(filters.workMode));
      const matchesLocation =
        !filters.location || normalize(job.city) === normalize(filters.location);
      const matchesExperience =
        !filters.experience ||
        normalize(job.experience) === normalize(filters.experience);
      const matchesCompany =
        !filters.company ||
        normalize(job.company) === normalize(filters.company);
      const matchesCountry =
        !filters.country ||
        normalize(job.country) === normalize(filters.country);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesMode &&
        matchesLocation &&
        matchesExperience &&
        matchesCompany &&
        matchesCountry
      );
    });
  }, [jobs, filters]);

  const quickLocationOptions = useMemo(
    () => locationOptions.slice(0, 6),
    [locationOptions]
  );

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / JOBS_PER_PAGE));
  const pagedJobs = filteredJobs.slice(
    (currentPage - 1) * JOBS_PER_PAGE,
    currentPage * JOBS_PER_PAGE
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, searchText, locationSearch, jobs.length]);

  const resetFilters = () => {
    setFilters(defaultFilters);
    setSearchText("");
    setLocationSearch("");
  };

  const currentYear = new Date().getFullYear();

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div
        id="jobs_listing_wrapper"
        className="container common_listing_wrapper"
      >
        <div
          className="common_breadcrumb"
          itemScope
          itemType="http://schema.org/BreadcrumbList"
        >
          <span
            className="firstSpan"
            itemProp="itemListElement"
            itemScope
            itemType="http://schema.org/ListItem"
          >
            <a title="Home" itemProp="item" href="/">
              <span itemProp="name">Home</span>
            </a>
            <meta itemProp="position" content="1" />
          </span>
          <span
            className="firstSpan"
            itemProp="itemListElement"
            itemScope
            itemType="http://schema.org/ListItem"
          >
            <a title="Jobs" itemProp="item" href="/jobs">
              <span itemProp="name">Jobs</span>
            </a>
            <meta itemProp="position" content="2" />
          </span>
        </div>

        <h1>Jobs for {currentYear}</h1>

        <article className="sanitize_content">
          <p>
            Explore curated full-time opportunities sourced from trusted hiring
            partners. Use the filters to narrow down by category, work model,
            city, or company and click <strong>Apply Now</strong> to share your
            profile instantly.
          </p>
        </article>

        <div className="main_listing_wrapper">
          <aside id="listing_filter_wrapper">
            <div className="fileter_closer">
              <span>Filters</span>
              <button
                type="button"
                className="close_filter"
                aria-label="Clear filters"
                onClick={resetFilters}
              ></button>
            </div>

            <div className="listing_filter_parent">
              <div className="listing_filter_div">
                <p className="filter_type">Search</p>
                <input
                  type="text"
                  placeholder="Search by role, company or skill"
                  className="filterSearchText w-full"
                  value={searchText}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSearchText(value);
                    setFilters((prev) => ({ ...prev, search: value }));
                  }}
                />
              </div>

              {categoryOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Popular Categories</p>
                  <select
                    value={filters.category}
                    onChange={(event) =>
                      setFilters((prev) => ({
                        ...prev,
                        category: event.target.value,
                      }))
                    }
                  >
                    <option value="">All Categories</option>
                    {categoryOptions.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {workModeOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Working Hours</p>
                  {workModeOptions.map((mode) => (
                    <div className="radio_input" key={mode}>
                      <input
                        type="radio"
                        name="workMode"
                        id={`mode-${safeId(mode)}`}
                        checked={filters.workMode === mode}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            workMode: prev.workMode === mode ? "" : mode,
                          }))
                        }
                      />
                      <label htmlFor={`mode-${safeId(mode)}`}>{mode}</label>
                    </div>
                  ))}
                  <div className="radio_input">
                    <input
                      type="radio"
                      name="workMode"
                      id="mode-all"
                      checked={!filters.workMode}
                      onChange={() =>
                        setFilters((prev) => ({ ...prev, workMode: "" }))
                      }
                    />
                    <label htmlFor="mode-all">All</label>
                  </div>
                </div>
              )}

              {locationOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Select or Search location</p>
                  <div className="search_wrapper">
                    <input
                      type="text"
                      placeholder="Search"
                      className="filterSearchText"
                      value={locationSearch}
                      onChange={(event) => setLocationSearch(event.target.value)}
                    />
                    <div className="search_data">
                      <div className="filterUrlDiv examFilterUrl search_list">
                        {(locationOptions.length ? locationOptions : []).filter(
                          (city) =>
                            normalize(city).includes(normalize(locationSearch))
                        ).map((city) => (
                          <div className="radio_input" key={city}>
                            <input
                              type="radio"
                              name="city"
                              id={`city-${safeId(city)}`}
                              checked={filters.location === city}
                              onChange={() =>
                                setFilters((prev) => ({
                                  ...prev,
                                  location: prev.location === city ? "" : city,
                                }))
                              }
                            />
                            <label htmlFor={`city-${safeId(city)}`}>{city}</label>
                          </div>
                        ))}
                        <div className="radio_input">
                          <input
                            type="radio"
                            name="city"
                            id="city-all"
                            checked={!filters.location}
                            onChange={() =>
                              setFilters((prev) => ({ ...prev, location: "" }))
                            }
                          />
                          <label htmlFor="city-all">All</label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {experienceOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Work Experience</p>
                  {experienceOptions.map((exp) => (
                    <div className="radio_input" key={exp}>
                      <input
                        type="radio"
                        name="experience"
                        id={`experience-${safeId(exp)}`}
                        checked={filters.experience === exp}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            experience: prev.experience === exp ? "" : exp,
                          }))
                        }
                      />
                      <label htmlFor={`experience-${safeId(exp)}`}>{exp}</label>
                    </div>
                  ))}
                  <div className="radio_input">
                    <input
                      type="radio"
                      name="experience"
                      id="experience-all"
                      checked={!filters.experience}
                      onChange={() =>
                        setFilters((prev) => ({ ...prev, experience: "" }))
                      }
                    />
                    <label htmlFor="experience-all">All</label>
                  </div>
                </div>
              )}

              {companyOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Company</p>
                  <select
                    value={filters.company}
                    onChange={(event) =>
                      setFilters((prev) => ({
                        ...prev,
                        company: event.target.value,
                      }))
                    }
                  >
                    <option value="">All Companies</option>
                    {companyOptions.map((company) => (
                      <option key={company} value={company}>
                        {company}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {countryOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Country</p>
                  {countryOptions.map((country) => (
                    <div className="radio_input" key={country}>
                      <input
                        type="radio"
                        name="country"
                        id={`country-${safeId(country)}`}
                        checked={filters.country === country}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            country: prev.country === country ? "" : country,
                          }))
                        }
                      />
                      <label htmlFor={`country-${safeId(country)}`}>
                        {country}
                      </label>
                    </div>
                  ))}
                  <div className="radio_input">
                    <input
                      type="radio"
                      name="country"
                      id="country-all"
                      checked={!filters.country}
                      onChange={() =>
                        setFilters((prev) => ({ ...prev, country: "" }))
                      }
                    />
                    <label htmlFor="country-all">All</label>
                  </div>
                </div>
              )}
            </div>
          </aside>

          <section id="listing_data_wrapper">
            <div className="filter_and_clear_wrapper">
              <button className="clear_filter" onClick={resetFilters}>
                Clear All
              </button>
              <span
                id="mobileFilter"
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (typeof window === "undefined") return;
                  document
                    .getElementById("listing_filter_wrapper")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    document
                      .getElementById("listing_filter_wrapper")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
              >
                Filters
              </span>
            </div>

            {loading ? (
              <div className="py-12 flex justify-center">
                <div className="w-10 h-10 border-4 border-[#a03318] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-10 text-center">
                <p className="text-lg font-semibold text-gray-800">
                  No jobs found
                </p>
                <p className="text-gray-500 mt-2">
                  Try updating your filters or search keywords.
                </p>
              </div>
            ) : (
              <div className="internship_card_grid">
                {quickLocationOptions.length > 0 && (
                  <div className="job_quick_filters">
                    {quickLocationOptions.map((city) => (
                      <button
                        key={city}
                        type="button"
                        className={filters.location === city ? "active" : ""}
                        onClick={() =>
                          setFilters((prev) => ({
                            ...prev,
                            location: prev.location === city ? "" : city,
                          }))
                        }
                      >
                        {city}
                      </button>
                    ))}
                  </div>
                )}
                {pagedJobs.map((job) => (
                  <article key={job.id} className="internship_card shadow-md">
                    <div className="job_card_header">
                      <div>
                        <h3>{job.title}</h3>
                        <p className="internship_company">
                          {job.company || "Company undisclosed"}
                        </p>
                      </div>
                      <div className="job_card_logo">
                        {job.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={job.logoUrl} alt={job.company || job.title} />
                        ) : (
                          (job.company || job.title)
                            .split(" ")
                            .map((word) => word[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()
                        )}
                      </div>
                    </div>

                    <div className="internship_meta_grid">
                      <div>
                        <span>Salary</span>
                        <p>{formatSalary(job.salary)}</p>
                      </div>
                      <div>
                        <span>Apply By</span>
                        <p>{formatDate(job.applyBy)}</p>
                      </div>
                      <div>
                        <span>Experience</span>
                        <p>{job.experience || "Freshers welcome"}</p>
                      </div>
                      <div>
                        <span>Working</span>
                        <p>{job.workMode || job.workType || "Flexible"}</p>
                      </div>
                    </div>

                    {(job.skills.length > 0 || job.categories.length > 0) && (
                      <div className="internship_tags">
                        {(job.skills.length > 0
                          ? job.skills.slice(0, 4)
                          : job.categories.slice(0, 4)
                        ).map((item) => (
                          <span key={item} className="tag_chip subtle">
                            {item}
                          </span>
                        ))}
                      </div>
                    )}

                    {job.location && (
                      <p className="job_location_text">
                        <span aria-hidden="true">📍</span>
                        {job.location}
                      </p>
                    )}

                    <div className="internship_actions">
                      <button
                        type="button"
                        className="more_details_btn"
                        onClick={() =>
                          (window.location.href = `/jobs/${generateSlug(
                            job.title
                          )}`)
                        }
                      >
                        More Details →
                      </button>
                      <button
                        type="button"
                        className="secondary_btn"
                        onClick={() => alert("Thanks for following!")}
                      >
                        Follow
                      </button>
                      <button
                        type="button"
                        className="apply_btn"
                        onClick={() => {
                          setSelectedJob(job);
                          setApplyForm({
                            fullName: "",
                            phone: "",
                            email: "",
                            experience: "",
                          });
                          setShowApplyModal(true);
                        }}
                      >
                        Apply Now
                      </button>
                    </div>
                  </article>
                ))}
                {totalPages > 1 && (
                  <div className="pagination">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((prev) => prev - 1)}
                    >
                      Prev
                    </button>
                    {Array.from({ length: totalPages }).map((_, idx) => {
                      const page = idx + 1;
                      return (
                        <button
                          type="button"
                          key={page}
                          className={page === currentPage ? "active" : ""}
                          onClick={() => setCurrentPage(page)}
                        >
                          {page}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((prev) => prev + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {showApplyModal && selectedJob && (
        <div className="internship_modal" role="dialog" aria-modal="true">
          <div
            className="internship_modal_backdrop"
            onClick={() => setShowApplyModal(false)}
          />
          <div className="internship_modal_content">
            <button
              type="button"
              className="modal_close"
              onClick={() => setShowApplyModal(false)}
              aria-label="Close"
            >
              &times;
            </button>
            <h2>Register to Apply</h2>
            <p className="modal_subtitle">
              {selectedJob.title} at {selectedJob.company}
            </p>

            <form
              className="internship_form"
              onSubmit={(event) => {
                event.preventDefault();
                console.log("Job application", {
                  job: selectedJob.id,
                  ...applyForm,
                });
                alert("Thanks! Our placement team will reach out soon.");
                setShowApplyModal(false);
              }}
            >
              <label>
                Full Name
                <input
                  type="text"
                  required
                  value={applyForm.fullName}
                  onChange={(event) =>
                    setApplyForm((prev) => ({
                      ...prev,
                      fullName: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Mobile Number
                <div className="phone_input">
                  <span>+91</span>
                  <input
                    type="tel"
                    pattern="[0-9]{10}"
                    required
                    value={applyForm.phone}
                    onChange={(event) =>
                      setApplyForm((prev) => ({
                        ...prev,
                        phone: event.target.value,
                      }))
                    }
                  />
                </div>
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={applyForm.email}
                  onChange={(event) =>
                    setApplyForm((prev) => ({
                      ...prev,
                      email: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Total Experience
                <input
                  type="text"
                  placeholder="e.g. 2 years"
                  required
                  value={applyForm.experience}
                  onChange={(event) =>
                    setApplyForm((prev) => ({
                      ...prev,
                      experience: event.target.value,
                    }))
                  }
                />
              </label>

              <button type="submit" className="apply_btn w-full mt-4">
                Submit Application
              </button>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}
