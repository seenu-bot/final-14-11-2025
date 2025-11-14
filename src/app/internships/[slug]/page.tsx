"use client";

import React, { useEffect, useState } from "react";
import { use } from "react";
import { useRouter } from "next/navigation";
import { collection, getDocs, query } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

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

const uniqueStrings = (values: string[]): string[] => {
  return Array.from(
    new Set(values.filter(Boolean).map((value) => value.trim()))
  ).filter(Boolean);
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

const generateSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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

export default function InternshipDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [internship, setInternship] = useState<Internship | null>(null);
  const [loading, setLoading] = useState(true);
  const [similarInternships, setSimilarInternships] = useState<Internship[]>([]);

  useEffect(() => {
    const fetchInternship = async () => {
      try {
        const q = query(collection(db, "internships"));
        const querySnapshot = await getDocs(q);
        const list = querySnapshot.docs.map(mapDocToInternship);

        const found =
          list.find((item) => generateSlug(item.title) === slug) ||
          list.find((item) => item.id === slug) ||
          null;
        setInternship(found);
        setSimilarInternships(list.filter((item) => item.id !== found?.id).slice(0, 3));
      } catch (error) {
        console.error("Error fetching internship:", error);
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchInternship();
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

  const openings =
    internship?.rawData?.openings ||
    internship?.rawData?.numberOfOpenings ||
    "Not specified";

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

  if (!internship) {
    return (
      <main className="min-h-screen bg-gray-50">
        <Header />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-semibold text-gray-800 mb-4">
            Internship Not Found
          </h1>
          <button
            onClick={() => router.push("/internships")}
            className="text-[#a03318] hover:underline"
          >
            ← Back to Internships
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div className="container mx-auto px-4 py-8 job_detail_layout">
        <nav className="text-sm mb-6 text-gray-500 col-span-2">
          <a href="/" className="hover:underline text-[#a03318]">
            Home
          </a>{" "}
          /{" "}
          <a href="/internships" className="hover:underline text-[#a03318]">
            Internships
          </a>{" "}
          / <span className="text-gray-700">{internship.title}</span>
        </nav>

        <div className="job_detail_main">
          <div className="job_detail_header">
            <div>
              <h1>{internship.title}</h1>
              {internship.company && (
                <p className="company_name">{internship.company}</p>
              )}
              {internship.location && (
                <p className="job_location_text">{internship.location}</p>
              )}
            </div>
            <div className="job_action_row">
              <button type="button" className="secondary_btn">
                Follow
              </button>
              {internship.applyLink && (
                <a
                  href={internship.applyLink}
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
            {internship.mode && <span>{internship.mode}</span>}
            {internship.duration && <span>{internship.duration}</span>}
            {internship.type && <span>{internship.type}</span>}
            {internship.stipend && <span>{formatStipend(internship.stipend)}</span>}
            {internship.applyBy && (
              <span>Apply by {formatDate(internship.applyBy)}</span>
            )}
          </div>

          <section className="job_detail_section">
            <h2>About the Internship</h2>
            {renderValue(internship.description) || (
              <p className="text-gray-600">
                Description will be updated soon.
              </p>
            )}
            {internship.responsibilities.length > 0 && (
              <>
                <h3>Role Overview</h3>
                <ol className="job_numbered_list">
                  {internship.responsibilities.map((item, idx) => (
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
              <h2>Start Date</h2>
              <p className="text-gray-700">
                {internship.startDate || "Immediately"}
              </p>
            </section>
          </div>

          {internship.perks.length > 0 && (
            <section className="job_detail_section">
              <h2>Perks of this Internship</h2>
              <div className="job_perk_list">
                {internship.perks.map((perk) => (
                  <span key={perk} className="job_perk_chip">
                    {perk}
                  </span>
                ))}
              </div>
            </section>
          )}

          {internship.skills.length > 0 && (
            <section className="job_detail_section">
              <h2>Skills</h2>
              <div className="job_perk_list">
                {internship.skills.map((skill) => (
                  <span key={skill} className="job_perk_chip subtle">
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          )}

          {internship.requirements.length > 0 && (
            <section className="job_detail_section">
              <h2>Other Requirements</h2>
              <ul className="job_numbered_list">
                {internship.requirements.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="job_detail_sidebar">
          <div className="similar_jobs_card">
            <h3>Similar Internship Programs</h3>
            {similarInternships.map((item) => (
              <div key={item.id} className="similar_job_entry">
                <div className="similar_job_body">
                  <p className="similar_job_title">{item.title}</p>
                  <p className="similar_job_company">{item.company}</p>
                  <div className="similar_job_meta">
                    <span>{formatStipend(item.stipend)}</span>
                    {item.applyBy && <span>Apply by {formatDate(item.applyBy)}</span>}
                    {item.duration && <span>{item.duration}</span>}
                  </div>
                </div>
                <div className="similar_job_actions">
                  <button
                    type="button"
                    className="secondary_btn"
                    onClick={() => router.push(`/internships/${generateSlug(item.title)}`)}
                  >
                    Follow
                  </button>
                  <button
                    type="button"
                    className="apply_btn"
                    onClick={() => router.push(`/internships/${generateSlug(item.title)}`)}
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
        <span>{internship.title}</span>
        <div className="job_action_row">
          <button type="button" className="secondary_btn">
            Follow
          </button>
          {internship.applyLink && (
            <a
              href={internship.applyLink}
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

