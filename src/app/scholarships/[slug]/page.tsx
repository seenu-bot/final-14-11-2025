"use client";

import React, { useEffect, useState } from "react";
import { use } from "react";
import { useRouter } from "next/navigation";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

type Scholarship = {
  id: string;
  title: string;
  provider?: string;
  amount?: string;
  deadline?: string;
  description?: string;
  details?: string;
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

const splitToArray = (value: any): string[] => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => item?.toString().trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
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
    details: data.details || data.fullDescription || data.description,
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

export default function ScholarshipDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [scholarship, setScholarship] = useState<Scholarship | null>(null);
  const [loading, setLoading] = useState(true);
  const [similarScholarships, setSimilarScholarships] = useState<Scholarship[]>([]);

  useEffect(() => {
    const fetchScholarship = async () => {
      try {
        const q = query(collection(db, "scholarships"));
        const querySnapshot = await getDocs(q);

        const all = querySnapshot.docs.map(mapDocToScholarship);
        const found =
          all.find((item) => generateSlug(item.title) === slug) ||
          all.find((item) => item.id === slug) ||
          null;
        setScholarship(found);
        setSimilarScholarships(all.filter((item) => item.id !== found?.id).slice(0, 3));
      } catch (error) {
        console.error("Error fetching scholarship:", error);
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchScholarship();
    }
  }, [slug]);

  const renderValue = (value: any): React.ReactNode => {
    if (value === null || value === undefined) return null;
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "number") return value.toString();
    if (typeof value === "string") {
      if (value.includes("<")) {
        return (
          <div
            className="sanitize_content"
            dangerouslySetInnerHTML={{ __html: value }}
          />
        );
      }
      return (
        <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">
          {value}
        </p>
      );
    }
    if (Array.isArray(value)) {
      if (value.length === 0) return null;
      return (
        <ul className="list-disc pl-5 space-y-1">
          {value.map((item, idx) => (
            <li key={idx}>{String(item)}</li>
          ))}
        </ul>
      );
    }
    if (typeof value === "object") {
      return (
        <div className="space-y-2">
          {Object.entries(value).map(([key, val]) => (
            <div key={key} className="pl-4 border-l-2 border-gray-200">
              <strong className="text-gray-800">{key}:</strong>{" "}
              <span className="text-gray-700">{String(val)}</span>
            </div>
          ))}
        </div>
      );
    }
    return <p className="text-gray-700">{String(value)}</p>;
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50">
        <Header />
        <div className="container mx-auto px-4 py-20 flex justify-center">
          <div className="w-10 h-10 border-4 border-[#a03318] border-t-transparent rounded-full animate-spin" />
        </div>
        <Footer />
      </main>
    );
  }

  if (!scholarship) {
    return (
      <main className="min-h-screen bg-gray-50">
        <Header />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-semibold text-gray-800 mb-4">
            Scholarship Not Found
          </h1>
          <button
            onClick={() => router.push("/scholarships")}
            className="text-[#a03318] hover:underline"
          >
            ← Back to Scholarships
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  const locationText =
    scholarship.states.length > 0
      ? `${scholarship.states.slice(0, 3).join(", ")}${
          scholarship.states.length > 3 ? " +" + (scholarship.states.length - 3) + " more" : ""
        }`
      : scholarship.country || "Worldwide";

  const detailPairs = [
    { label: "Scholarship Amount", value: formatAmount(scholarship.amount) },
    { label: "Deadline", value: formatDeadline(scholarship.deadline) },
    { label: "Eligible Courses", value: scholarship.courses.join(", ") },
    { label: "Academic Level", value: scholarship.levels.join(", ") },
    { label: "Country", value: scholarship.country },
    {
      label: "States Covered",
      value: scholarship.states.slice(0, 10).join(", "),
    },
    {
      label: "Application Process",
      value: scholarship.rawData?.applicationProcess,
    },
    {
      label: "Application Mode",
      value: scholarship.rawData?.applicationType || scholarship.rawData?.mode,
    },
    { label: "Duration", value: scholarship.rawData?.duration },
    {
      label: "Minimum GPA",
      value: scholarship.rawData?.minimumGPA,
    },
  ].filter((item) => item.value);

  const providerDetails = [
    { label: "Provider Name", value: scholarship.provider },
    { label: "Contact", value: scholarship.rawData?.providerContact },
    { label: "Email", value: scholarship.rawData?.providerEmail },
    { label: "Website", value: scholarship.rawData?.website },
  ].filter((item) => item.value);

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div className="container mx-auto px-4 py-8 job_detail_layout">
        <nav className="text-sm mb-6 text-gray-500 col-span-2">
          <a href="/" className="hover:underline text-[#a03318]">
            Home
          </a>{" "}
          /{" "}
          <a href="/scholarships" className="hover:underline text-[#a03318]">
            Scholarships
          </a>{" "}
          / <span className="text-gray-700">{scholarship.title}</span>
        </nav>

        <div className="job_detail_main">
          <div className="job_detail_header">
            <div>
              <h1>{scholarship.title}</h1>
              {scholarship.provider && (
                <p className="company_name">{scholarship.provider}</p>
              )}
              <p className="job_location_text">{locationText}</p>
            </div>
            <div className="job_action_row">
              <button type="button" className="secondary_btn">
                Follow
              </button>
              {scholarship.applicationLink && (
                <a
                  href={scholarship.applicationLink}
                  target="_blank"
                  rel="noreferrer"
                  className="apply_btn"
                >
                  Apply Now
                </a>
              )}
            </div>
          </div>

          <div className="job_info_badges">
            {scholarship.amount && <span>{formatAmount(scholarship.amount)}</span>}
            {scholarship.deadline && (
              <span>Apply by {formatDeadline(scholarship.deadline)}</span>
            )}
            {scholarship.courses.length > 0 && (
              <span>{scholarship.courses.slice(0, 2).join(", ")}</span>
            )}
            {scholarship.levels.length > 0 && (
              <span>{scholarship.levels.join(", ")}</span>
            )}
          </div>

          <section className="job_detail_section" id="about">
            <h2>About the Scholarship</h2>
            {renderValue(scholarship.details || scholarship.description) || (
              <p className="text-gray-600">Details will be updated soon.</p>
            )}
          </section>

          {detailPairs.length > 0 && (
            <section className="job_detail_section">
              <h2>Scholarship Details</h2>
              <div className="detail_table">
                {detailPairs.map((item) => (
                  <div key={item.label} className="detail_row">
                    <span>{item.label}</span>
                    <p>{item.value}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {scholarship.eligibility && (
            <section className="job_detail_section" id="eligibility">
              <h2>Eligibility Criteria</h2>
              {renderValue(scholarship.eligibility)}
            </section>
          )}

          {scholarship.benefits.length > 0 && (
            <section className="job_detail_section" id="benefits">
              <h2>Benefits</h2>
              <ul className="job_bullet_list">
                {scholarship.benefits.map((benefit, idx) => (
                  <li key={idx}>{benefit}</li>
                ))}
              </ul>
            </section>
          )}

          {scholarship.documents.length > 0 && (
            <section className="job_detail_section" id="documents">
              <h2>Documents Required</h2>
              <ul className="job_bullet_list">
                {scholarship.documents.map((doc, idx) => (
                  <li key={idx}>{doc}</li>
                ))}
              </ul>
            </section>
          )}

          {scholarship.states.length > 0 && (
            <section className="job_detail_section">
              <h2>Available States</h2>
              <div className="job_perk_list">
                {scholarship.states.map((state) => (
                  <span key={state} className="job_perk_chip subtle">
                    {state}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="job_detail_sidebar">
          <div className="similar_jobs_card">
            <h3>Similar Scholarship Programs</h3>
            {similarScholarships.map((item) => (
              <div key={item.id} className="similar_job_entry">
                <div className="similar_job_body">
                  <p className="similar_job_title">{item.title}</p>
                  {item.provider && (
                    <p className="similar_job_company">{item.provider}</p>
                  )}
                  <div className="similar_job_meta">
                    <span>{formatAmount(item.amount)}</span>
                    {item.deadline && (
                      <span>Apply by {formatDeadline(item.deadline)}</span>
                    )}
                    {item.courses[0] && <span>{item.courses[0]}</span>}
                  </div>
                </div>
                <div className="similar_job_actions">
                  <button
                    type="button"
                    className="secondary_btn"
                    onClick={() => router.push(`/scholarships/${generateSlug(item.title)}`)}
                  >
                    Follow
                  </button>
                  <button
                    type="button"
                    className="apply_btn"
                    onClick={() => router.push(`/scholarships/${generateSlug(item.title)}`)}
                  >
                    Apply Now
                  </button>
                </div>
              </div>
            ))}
          </div>

          {(providerDetails.length > 0 || scholarship.applicationLink) && (
            <div className="provider_card">
              <h3>Scholarship Provider Details</h3>
              {providerDetails.map((item) => (
                <div key={item.label} className="detail_row">
                  <span>{item.label}</span>
                  <p>{item.value}</p>
                </div>
              ))}
              {scholarship.applicationLink && (
                <a
                  href={scholarship.applicationLink}
                  target="_blank"
                  rel="noreferrer"
                  className="apply_btn w-full text-center"
                >
                  Apply Now
                </a>
              )}
            </div>
          )}

          <div className="toc_card">
            <h3>Table of Content</h3>
            <ul>
              <li>
                <a href="#about">About the Program</a>
              </li>
              {scholarship.eligibility && (
                <li>
                  <a href="#eligibility">Eligibility Criteria</a>
                </li>
              )}
              {scholarship.documents.length > 0 && (
                <li>
                  <a href="#documents">Documents Required</a>
                </li>
              )}
              {scholarship.benefits.length > 0 && (
                <li>
                  <a href="#benefits">Benefits</a>
                </li>
              )}
            </ul>
          </div>
        </aside>
      </div>

      <div className="job_sticky_bar">
        <span>{scholarship.title}</span>
        <div className="job_action_row">
          <button type="button" className="secondary_btn">
            Follow
          </button>
          {scholarship.applicationLink && (
            <a
              href={scholarship.applicationLink}
              target="_blank"
              rel="noreferrer"
              className="apply_btn"
            >
              Apply Now
            </a>
          )}
        </div>
      </div>

      <Footer />
    </main>
  );
}

