"use client";

import React, { useEffect, useState } from "react";
import { use } from "react";
import { useRouter } from "next/navigation";
import { collection, getDocs, query } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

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
  rawData: Record<string, any>;
};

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

const mapDocToJob = (doc: any): Job => {
  const data = doc.data();
  return {
    id: doc.id,
    title: data.title || data.role || data.position || "Job Opportunity",
    company:
      data.company ||
      data.organisation ||
      data.organization ||
      data.employer ||
      data.firm,
    location:
      data.locationText ||
      data.fullAddress ||
      [
        data.city || data.location?.city,
        data.state || data.location?.state || data.country,
      ]
        .filter(Boolean)
        .join(", "),
    city: data.city || data.location?.city,
    state: data.state || data.location?.state,
    country: data.country || data.location?.country,
    categories: collectFromSources(data, [
      "categories",
      "category",
      "domain",
      "function",
      "industry",
    ]),
    workType: data.type || data.employmentType,
    workMode:
      data.mode || data.workMode || data.locationType || data.jobType || data.workArrangement,
    salary: data.salary || data.salaryText,
    experience:
      data.experience ||
      data.experienceLevel ||
      data.experienceRequired ||
      data.minExperience,
    applyBy: data.applyBy || data.deadline || data.lastDate || data.closesOn,
    description: data.description || data.summary,
    responsibilities: splitToArray(data.responsibilities),
    requirements: splitToArray(data.requirements || data.eligibility),
    perks: splitToArray(data.perks || data.benefits),
    skills: splitToArray(data.skills || data.keySkills),
    applyLink: data.applyLink || data.applicationUrl || data.url,
    rawData: data,
  };
};

const generateSlug = (title: string): string =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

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

export default function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [similarJobs, setSimilarJobs] = useState<Job[]>([]);

  useEffect(() => {
    const fetchJob = async () => {
      try {
        const q = query(collection(db, "jobs"));
        const querySnapshot = await getDocs(q);
        const jobList = querySnapshot.docs.map(mapDocToJob);

        const matched =
          jobList.find((item) => generateSlug(item.title) === slug) ||
          jobList.find((item) => item.id === slug) ||
          null;

        setJob(matched);
        setSimilarJobs(jobList.filter((item) => item.id !== matched?.id).slice(0, 3));
      } catch (error) {
        console.error("Error fetching job:", error);
      } finally {
        setLoading(false);
      }
    };
    if (slug) fetchJob();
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

  if (!job) {
    return (
      <main className="min-h-screen bg-gray-50">
        <Header />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-semibold text-gray-800 mb-4">
            Job Not Found
          </h1>
          <button
            onClick={() => router.push("/jobs")}
            className="text-[#a03318] hover:underline"
          >
            ← Back to Jobs
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  const openings =
    job.rawData?.openings ||
    job.rawData?.numberOfOpenings ||
    job.rawData?.vacancies ||
    "Not specified";

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div className="container mx-auto px-4 py-8 job_detail_layout">
        <nav className="text-sm mb-6 text-gray-500 col-span-2">
          <a href="/" className="hover:underline text-[#a03318]">
            Home
          </a>{" "}
          /{" "}
          <a href="/jobs" className="hover:underline text-[#a03318]">
            Jobs
          </a>{" "}
          / <span className="text-gray-700">{job.title}</span>
        </nav>

        <div className="job_detail_main">
          <div className="job_detail_header">
            <div>
              <h1>{job.title}</h1>
              {job.company && <p className="company_name">{job.company}</p>}
              {job.location && <p className="job_location_text">{job.location}</p>}
            </div>
            <div className="job_action_row">
              <button type="button" className="secondary_btn">Follow</button>
              {job.applyLink && (
                <a
                  href={job.applyLink}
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
            {job.experience && (
              <span> {job.experience} </span>
            )}
            {job.workMode && <span>{job.workMode}</span>}
            {job.salary && <span>{formatSalary(job.salary)}</span>}
            {job.applyBy && <span>Apply by {formatDate(job.applyBy)}</span>}
          </div>

          <section className="job_detail_section">
            <h2>About the Job</h2>
            {renderValue(job.description) || (
              <p className="text-gray-600">Description coming soon.</p>
            )}
            {job.responsibilities.length > 0 && (
              <>
                <h3>Key Responsibilities</h3>
                <ol className="job_numbered_list">
                  {job.responsibilities.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ol>
              </>
            )}
          </section>

          <div className="job_detail_grid">
            <section className="job_detail_section">
              <h2>Number of Openings</h2>
              <p className="text-gray-700">{openings}</p>
            </section>
            <section className="job_detail_section">
              <h2>Working Model</h2>
              <p className="text-gray-700">{job.workMode || job.workType || "Flexible"}</p>
            </section>
          </div>

          {job.perks.length > 0 && (
            <section className="job_detail_section">
              <h2>Perks of this Job</h2>
              <div className="job_perk_list">
                {job.perks.map((perk) => (
                  <span key={perk} className="job_perk_chip">
                    {perk}
                  </span>
                ))}
              </div>
            </section>
          )}

          {job.skills.length > 0 && (
            <section className="job_detail_section">
              <h2>Skills</h2>
              <div className="job_perk_list">
                {job.skills.map((skill) => (
                  <span key={skill} className="job_perk_chip subtle">
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          )}

          {job.requirements.length > 0 && (
            <section className="job_detail_section">
              <h2>Requirements</h2>
              <ul className="job_bullet_list">
                {job.requirements.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="job_detail_sidebar">
          <div className="similar_jobs_card">
            <h3>Similar Job Programs</h3>
            {similarJobs.map((item) => (
              <div key={item.id} className="similar_job_entry">
                <div className="similar_job_body">
                  <p className="similar_job_title">{item.title}</p>
                  <p className="similar_job_company">{item.company}</p>
                  <div className="similar_job_meta">
                    <span>{formatSalary(item.salary)}</span>
                    {item.applyBy && <span>Apply by {formatDate(item.applyBy)}</span>}
                    {item.experience && <span>{item.experience}</span>}
                  </div>
                </div>
                <div className="similar_job_actions">
                  <button
                    type="button"
                    className="secondary_btn"
                    onClick={() => router.push(`/jobs/${generateSlug(item.title)}`)}
                  >
                    Follow
                  </button>
                  <button
                    type="button"
                    className="apply_btn"
                    onClick={() => router.push(`/jobs/${generateSlug(item.title)}`)}
                  >
                    Apply Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <div className="job_sticky_bar">
        <span>{job.title}</span>
        <div className="job_action_row">
          <button type="button" className="secondary_btn">Follow</button>
          {job.applyLink && (
            <a
              href={job.applyLink}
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

