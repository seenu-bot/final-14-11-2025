"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { db } from "@/firebase/firebase";
import { collection, onSnapshot, query } from "firebase/firestore";

type Internship = {
  id: string;
  title: string;
  company?: string;
  location?: string;
  city?: string;
  state?: string;
  country?: string;
  categories: string[];
  mode?: string;
  type?: string;
  stipend?: string;
  duration?: string;
  startDate?: string;
  applyBy?: string;
  description?: string;
  responsibilities: string[];
  requirements: string[];
  perks: string[];
  skills: string[];
  applyLink?: string;
  rawData: Record<string, any>;
};

type Filters = {
  search: string;
  category: string;
  workMode: string;
  location: string;
  duration: string;
  company: string;
  country: string;
};

const defaultFilters: Filters = {
  search: "",
  category: "",
  workMode: "",
  location: "",
  duration: "",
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

const uniqueStrings = (values: string[]): string[] => {
  return Array.from(
    new Set(values.filter(Boolean).map((value) => value.trim()))
  ).filter(Boolean);
};

const safeId = (label: string) =>
  label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const generateSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const mapDocToInternship = (doc: any): Internship => {
  const data = doc.data();
  const title =
    data.title || data.role || data.position || "Internship Opportunity";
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
    ...collectFromSources(data, [
      "categories",
      "category",
      "domain",
      "function",
      "industry",
    ]),
  ]);

  const mode =
    data.mode ||
    data.workMode ||
    data.locationType ||
    data.workType ||
    data.jobType;

  const duration =
    data.duration ||
    data.durationText ||
    data.tenure ||
    data.length ||
    data.weeks;

  const stipend =
    data.stipend ||
    data.stipendText ||
    data.salary ||
    data.pay ||
    (() => {
      const min = data.stipendMin || data.minStipend || data.stipend_from;
      const max = data.stipendMax || data.maxStipend || data.stipend_to;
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
    mode,
    type: data.type || data.internshipType || "Internship",
    stipend,
    duration,
    startDate: data.startDate || data.startFrom || data.starting || "",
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

const formatStipend = (value?: string) => {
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

export default function InternshipsPage() {
  const [internships, setInternships] = useState<Internship[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [searchText, setSearchText] = useState("");
  const [locationSearch, setLocationSearch] = useState("");
  const [selectedInternship, setSelectedInternship] = useState<Internship | null>(null);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    course: "",
  });

  useEffect(() => {
    const q = query(collection(db, "internships"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map(mapDocToInternship);
        setInternships(list);
        setLoading(false);
      },
      (error) => {
        console.error("Error loading internships:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    internships.forEach((internship) => {
      internship.categories.forEach((category) => set.add(category));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [internships]);

  const modeOptions = useMemo(() => {
    const set = new Set<string>();
    internships.forEach((internship) => {
      if (internship.mode) set.add(internship.mode);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [internships]);

  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    internships.forEach((internship) => {
      if (internship.city) set.add(internship.city);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [internships]);

  const durationOptions = useMemo(() => {
    const set = new Set<string>();
    internships.forEach((internship) => {
      if (internship.duration) set.add(internship.duration);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [internships]);

  const companyOptions = useMemo(() => {
    const set = new Set<string>();
    internships.forEach((internship) => {
      if (internship.company) set.add(internship.company);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [internships]);

  const countryOptions = useMemo(() => {
    const set = new Set<string>();
    internships.forEach((internship) => {
      if (internship.country) set.add(internship.country);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [internships]);

  const workingModeOptions = useMemo(() => {
    const set = new Set<string>();
    internships.forEach((internship) => {
      if (internship.mode) set.add(internship.mode);
      if (internship.type) set.add(internship.type);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [internships]);

  const filteredInternships = useMemo(() => {
    return internships.filter((internship) => {
      const matchesSearch =
        !filters.search ||
        normalize(internship.title).includes(normalize(filters.search)) ||
        normalize(internship.company).includes(normalize(filters.search)) ||
        internship.skills.some((skill) =>
          normalize(skill).includes(normalize(filters.search))
        );
      const matchesCategory =
        !filters.category ||
        internship.categories.some(
          (category) => normalize(category) === normalize(filters.category)
        );
      const matchesMode =
        !filters.workMode ||
        (internship.mode &&
          normalize(internship.mode) === normalize(filters.workMode)) ||
        (internship.type &&
          normalize(internship.type) === normalize(filters.workMode));
      const matchesLocation =
        !filters.location ||
        normalize(internship.city) === normalize(filters.location);
      const matchesDuration =
        !filters.duration ||
        normalize(internship.duration) === normalize(filters.duration);
      const matchesCompany =
        !filters.company ||
        normalize(internship.company) === normalize(filters.company);
      const matchesCountry =
        !filters.country ||
        normalize(internship.country) === normalize(filters.country);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesMode &&
        matchesLocation &&
        matchesDuration &&
        matchesCompany &&
        matchesCountry
      );
    });
  }, [internships, filters]);

  const resetFilters = () => {
    setFilters(defaultFilters);
    setSearchText("");
  };

  const currentYear = new Date().getFullYear();

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div
        id="internship_listing_wrapper"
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
            <a title="Internships" itemProp="item" href="/internships">
              <span itemProp="name">Internships</span>
            </a>
            <meta itemProp="position" content="2" />
          </span>
        </div>

        <h1>Internships for {currentYear}</h1>

        <article className="sanitize_content">
          <p>
            Discover curated internship opportunities sourced directly from our
            partner network. Use the filters to narrow down by category, work
            mode, cities, or duration and click <strong>Apply Now</strong> to
            visit the official application link.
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
                  <p className="filter_type">Category</p>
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

              {modeOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Working Hours</p>
                  {modeOptions.map((mode) => (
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
                  <p className="filter_type">City</p>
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
                        {(locationOptions.length ? locationOptions : []).filter((city) =>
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

              {durationOptions.length > 0 && (
                <div className="listing_filter_div">
                  <p className="filter_type">Duration</p>
                  {durationOptions.map((duration) => (
                    <div className="radio_input" key={duration}>
                      <input
                        type="radio"
                        name="duration"
                        id={`duration-${safeId(duration)}`}
                        checked={filters.duration === duration}
                        onChange={() =>
                          setFilters((prev) => ({
                            ...prev,
                            duration: prev.duration === duration ? "" : duration,
                          }))
                        }
                      />
                      <label htmlFor={`duration-${safeId(duration)}`}>
                        {duration}
                      </label>
                    </div>
                  ))}
                  <div className="radio_input">
                    <input
                      type="radio"
                      name="duration"
                      id="duration-all"
                      checked={!filters.duration}
                      onChange={() =>
                        setFilters((prev) => ({ ...prev, duration: "" }))
                      }
                    />
                    <label htmlFor="duration-all">All</label>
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
            ) : filteredInternships.length === 0 ? (
              <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-10 text-center">
                <p className="text-lg font-semibold text-gray-800">
                  No internships found
                </p>
                <p className="text-gray-500 mt-2">
                  Try updating your filters or search keywords.
                </p>
              </div>
            ) : (
              <div className="internship_card_grid">
                {filteredInternships.map((internship) => (
                  <article key={internship.id} className="internship_card shadow-md">
                    <div className="internship_header">
                      <div>
                        <h3>{internship.title}</h3>
                        <p className="internship_company">
                          {internship.company || "Company undisclosed"}
                        </p>
                      </div>
                      {internship.mode && (
                        <span className="tag_chip">{internship.mode}</span>
                      )}
                    </div>

                    <div className="internship_meta_grid">
                      <div>
                        <span>Stipend</span>
                        <p>{formatStipend(internship.stipend)}</p>
                      </div>
                      <div>
                        <span>Apply By</span>
                        <p>{formatDate(internship.applyBy)}</p>
                      </div>
                      <div>
                        <span>Duration</span>
                        <p>{internship.duration || "Not specified"}</p>
                      </div>
                      <div>
                        <span>Working</span>
                        <p>{internship.mode || internship.type || "Flexible"}</p>
                      </div>
                    </div>

                    {(internship.skills.length > 0 ||
                      internship.categories.length > 0) && (
                      <div className="internship_tags">
                        {(internship.skills.length > 0
                          ? internship.skills.slice(0, 4)
                          : internship.categories.slice(0, 4)
                        ).map((item) => (
                          <span key={item} className="tag_chip subtle">
                            {item}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="internship_actions">
                      <button
                        type="button"
                        className="secondary_btn"
                        onClick={() =>
                          (window.location.href = `/internships/${generateSlug(
                            internship.title
                          )}`)
                        }
                      >
                        More Details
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
                          setSelectedInternship(internship);
                          setApplyForm({
                            fullName: "",
                            phone: "",
                            email: "",
                            course: "",
                          });
                          setShowApplyModal(true);
                        }}
                      >
                        Apply Now
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {showApplyModal && selectedInternship && (
        <div className="internship_modal" role="dialog" aria-modal="true">
          <div className="internship_modal_backdrop" onClick={() => setShowApplyModal(false)} />
          <div className="internship_modal_content">
            <button
              type="button"
              className="modal_close"
              onClick={() => setShowApplyModal(false)}
              aria-label="Close"
            >
              &times;
            </button>
            <h2>Register to Apply Now Internship</h2>
            <p className="modal_subtitle">
              {selectedInternship.title} at {selectedInternship.company}
            </p>

            <form
              className="internship_form"
              onSubmit={(event) => {
                event.preventDefault();
                console.log("Internship application", {
                  internship: selectedInternship.id,
                  ...applyForm,
                });
                alert("Thanks! Our team will reach out soon.");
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
                Current Course
                <input
                  type="text"
                  placeholder="e.g. BCA"
                  required
                  value={applyForm.course}
                  onChange={(event) =>
                    setApplyForm((prev) => ({
                      ...prev,
                      course: event.target.value,
                    }))
                  }
                />
              </label>

              <button type="submit" className="apply_btn w-full mt-4">
                Register
              </button>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}
