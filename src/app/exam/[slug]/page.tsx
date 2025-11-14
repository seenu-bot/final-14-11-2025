"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Image from "next/image";
import Link from "next/link";
import { db } from "@/firebase/firebase";
import { collection, getDocs, query, orderBy } from "firebase/firestore";

type ExamDoc = {
  id: string;
  title?: string;
  shortName?: string;
  course?: string;
  examDate?: string;
  logo?: string;
  slug?: string;
  detailsUrl?: string;
  coursesOffered?: string[];
  examOverview?: {
    coursesOffered?: string[];
    eligibility?: string;
    syllabus?: string;
    applicationProcess?: string;
    importantDates?: any;
    examPattern?: string;
    examCenters?: string[];
  };
  description?: string;
  eligibility?: string;
  syllabus?: string;
  applicationProcess?: string;
  importantDates?: any;
  examPattern?: string;
  examCenters?: string[];
  applicationLink?: string;
  officialWebsite?: string;
  contactInfo?: any;
  [key: string]: any;
};

const generateSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const formatExamDate = (dateStr?: string): string => {
  if (!dateStr || dateStr === "N/A" || dateStr === "TBA") return "Not Announced";
  
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    
    const day = date.getDate();
    const month = date.toLocaleDateString("en-IN", { month: "long" });
    const year = date.getFullYear();
    
    const getOrdinal = (n: number) => {
      const s = ["th", "st", "nd", "rd"];
      const v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    };
    
    return `${getOrdinal(day)} ${month}, ${year}`;
  } catch {
    return dateStr;
  }
};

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
      <ul className="list-disc pl-5 space-y-2">
        {value.map((item, idx) => (
          <li key={idx} className="text-gray-700">
            {typeof item === "object" && item !== null ? (
              <div className="space-y-1">
                {Object.entries(item).map(([key, val]) => (
                  <div key={key}>
                    <strong className="text-gray-800 capitalize">
                      {key.replace(/([A-Z])/g, " $1").trim().replace(/^\w/, (c) => c.toUpperCase())}:
                    </strong>{" "}
                    <span className="text-gray-700">{renderValue(val)}</span>
                  </div>
                ))}
              </div>
            ) : (
              renderValue(item)
            )}
          </li>
        ))}
      </ul>
    );
  }
  if (typeof value === "object") {
    // Check if it's a date object
    if (value instanceof Date) {
      return formatExamDate(value.toISOString());
    }
    // Check if it has common date-like properties
    if (value.seconds || value.toDate) {
      try {
        const date = value.toDate ? value.toDate() : new Date(value.seconds * 1000);
        return formatExamDate(date.toISOString());
      } catch {
        // Fall through to object rendering
      }
    }
    // Render object as key-value pairs
    return (
      <div className="space-y-3">
        {Object.entries(value).map(([key, val]) => {
          const formattedKey = key
            .replace(/([A-Z])/g, " $1")
            .trim()
            .replace(/^\w/, (c) => c.toUpperCase());
          return (
            <div key={key} className="pl-4 border-l-2 border-gray-200">
              <strong className="text-gray-800 block mb-1">{formattedKey}:</strong>
              <div className="text-gray-700">{renderValue(val)}</div>
            </div>
          );
        })}
      </div>
    );
  }
  return <p className="text-gray-700">{String(value)}</p>;
};

export default function ExamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [exam, setExam] = useState<ExamDoc | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchExam = async () => {
      try {
        // Fetch from both collections
        const [examsSnapshot, keamExamsSnapshot] = await Promise.all([
          getDocs(query(collection(db, "exams"), orderBy("title"))),
          getDocs(query(collection(db, "keamExams"), orderBy("examName"))),
        ]);

        // Map keamExams to ExamDoc format
        const mappedKeam: ExamDoc[] = keamExamsSnapshot.docs.map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            title: data.examName || data.title,
            shortName: data.shortName || data.examShortName,
            course: Array.isArray(data.examOverview?.coursesOffered)
              ? data.examOverview?.coursesOffered?.[0]
              : data.course,
            examDate: data.examDate,
            logo: data.logo,
            slug: data.slug,
            detailsUrl: data.detailsUrl,
            coursesOffered: data.examOverview?.coursesOffered,
            examOverview: data.examOverview,
            ...data,
          };
        });

        // Combine all exams
        const allExams: ExamDoc[] = [
          ...examsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as ExamDoc)),
          ...mappedKeam,
        ];

        // Find exam by slug or id
        const found =
          allExams.find((item) => item.slug === slug) ||
          allExams.find((item) => generateSlug(item.title || "") === slug) ||
          allExams.find((item) => item.id === slug) ||
          null;

        setExam(found || null);
      } catch (error) {
        console.error("Error fetching exam:", error);
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchExam();
    }
  }, [slug]);

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50">
        <Header />
        <div className="container mx-auto px-4 py-20 flex justify-center">
          <div className="w-10 h-10 border-4 border-red-700 border-t-transparent rounded-full animate-spin" />
        </div>
        <Footer />
      </main>
    );
  }

  if (!exam) {
    return (
      <main className="min-h-screen bg-gray-50">
        <Header />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-semibold text-gray-800 mb-4">
            Exam Not Found
          </h1>
          <button
            onClick={() => router.push("/exams")}
            className="text-red-700 hover:underline"
          >
            ← Back to Exams
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  const examTitle = exam.title || exam.shortName || "Exam";
  const examYear = new Date().getFullYear();
  const coursesOffered = exam.coursesOffered || 
    exam.examOverview?.coursesOffered || 
    (exam.course ? [exam.course] : []);

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div className="container mx-auto px-4 py-10">
        {/* Breadcrumb */}
        <nav className="text-sm mb-6 text-gray-500">
          <Link href="/" className="hover:underline text-red-700">
            Home
          </Link>{" "}
          /{" "}
          <Link href="/exams" className="hover:underline text-red-700">
            Exams
          </Link>{" "}
          / <span>{examTitle}</span>
        </nav>

        {/* Header Section */}
        <div className="bg-white shadow-md rounded-2xl p-6 border border-gray-200 mb-8">
          <div className="flex flex-col md:flex-row md:items-start gap-6">
            {exam.logo && (
              <div className="flex-shrink-0">
                <div className="w-32 h-32 bg-gray-50 rounded-lg p-4 flex items-center justify-center">
                  <Image
                    src={exam.logo}
                    alt={`${examTitle} Logo`}
                    width={120}
                    height={120}
                    className="object-contain"
                    priority
                  />
                </div>
              </div>
            )}
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {examTitle} - {examYear}
              </h1>
              {exam.shortName && exam.shortName !== examTitle && (
                <p className="text-lg text-gray-600 mb-4">{exam.shortName}</p>
              )}
              
              <div className="grid md:grid-cols-2 gap-4 mt-4">
                <div>
                  <span className="text-sm font-semibold text-gray-500 uppercase">Course</span>
                  <p className="text-base font-semibold text-gray-900">
                    {coursesOffered.length > 0 
                      ? coursesOffered.join(", ") 
                      : exam.course || "N/A"}
                  </p>
                </div>
                <div>
                  <span className="text-sm font-semibold text-gray-500 uppercase">Exam Date</span>
                  <p className="text-base font-semibold text-gray-900">
                    {formatExamDate(exam.examDate)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid md:grid-cols-3 gap-8">
          {/* Left Column - Main Details */}
          <div className="md:col-span-2 space-y-6">
            {/* Description */}
            {exam.description && (
              <section className="bg-white rounded-2xl shadow-sm border p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">About the Exam</h2>
                {renderValue(exam.description)}
              </section>
            )}

            {/* Eligibility */}
            {(exam.eligibility || exam.examOverview?.eligibility) && (
              <section className="bg-white rounded-2xl shadow-sm border p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Eligibility Criteria</h2>
                {renderValue(exam.eligibility || exam.examOverview?.eligibility)}
              </section>
            )}

            {/* Exam Pattern */}
            {(exam.examPattern || exam.examOverview?.examPattern) && (
              <section className="bg-white rounded-2xl shadow-sm border p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Exam Pattern</h2>
                {(() => {
                  const pattern = exam.examPattern || exam.examOverview?.examPattern;
                  if (Array.isArray(pattern)) {
                    return (
                      <div className="space-y-3">
                        {pattern.map((item: any, idx: number) => {
                          if (typeof item === "object" && item !== null) {
                            return (
                              <div key={idx} className="p-4 bg-gray-50 rounded-lg">
                                {Object.entries(item).map(([key, val]) => {
                                  const formattedKey = key
                                    .replace(/([A-Z])/g, " $1")
                                    .trim()
                                    .replace(/^\w/, (c) => c.toUpperCase());
                                  return (
                                    <div key={key} className="mb-2 last:mb-0">
                                      <strong className="text-gray-800">{formattedKey}:</strong>{" "}
                                      <span className="text-gray-700">{renderValue(val)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          }
                          return (
                            <div key={idx} className="p-3 bg-gray-50 rounded-lg text-gray-700">
                              {renderValue(item)}
                            </div>
                          );
                        })}
                      </div>
                    );
                  }
                  return renderValue(pattern);
                })()}
              </section>
            )}

            {/* Syllabus */}
            {(exam.syllabus || exam.examOverview?.syllabus) && (
              <section className="bg-white rounded-2xl shadow-sm border p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Syllabus</h2>
                {renderValue(exam.syllabus || exam.examOverview?.syllabus)}
              </section>
            )}

            {/* Application Process */}
            {(exam.applicationProcess || exam.examOverview?.applicationProcess) && (
              <section className="bg-white rounded-2xl shadow-sm border p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Application Process</h2>
                {renderValue(exam.applicationProcess || exam.examOverview?.applicationProcess)}
              </section>
            )}

            {/* Important Dates */}
            {(exam.importantDates || exam.examOverview?.importantDates) && (
              <section className="bg-white rounded-2xl shadow-sm border p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Important Dates</h2>
                {(() => {
                  const dates = exam.importantDates || exam.examOverview?.importantDates;
                  if (Array.isArray(dates)) {
                    return (
                      <div className="space-y-3">
                        {dates.map((dateItem: any, idx: number) => {
                          if (typeof dateItem === "object" && dateItem !== null) {
                            const date = dateItem.date || dateItem.Date || dateItem.dateTime || dateItem.deadline;
                            const event = dateItem.event || dateItem.Event || dateItem.title || dateItem.name || dateItem.description;
                            const formattedDate = date ? formatExamDate(date) : "TBA";
                            return (
                              <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 bg-gray-50 rounded-lg">
                                <div className="font-semibold text-gray-900 min-w-[140px]">
                                  {formattedDate}
                                </div>
                                <div className="text-gray-700 flex-1">
                                  {event || renderValue(dateItem)}
                                </div>
                              </div>
                            );
                          }
                          return (
                            <div key={idx} className="p-3 bg-gray-50 rounded-lg text-gray-700">
                              {renderValue(dateItem)}
                            </div>
                          );
                        })}
                      </div>
                    );
                  }
                  return renderValue(dates);
                })()}
              </section>
            )}

            {/* Exam Centers */}
            {(exam.examCenters || exam.examOverview?.examCenters) && (
              <section className="bg-white rounded-2xl shadow-sm border p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Exam Centers</h2>
                {renderValue(exam.examCenters || exam.examOverview?.examCenters)}
              </section>
            )}
          </div>

          {/* Right Column - Sidebar */}
          <div className="space-y-6">
            {/* Quick Info Card */}
            <div className="bg-white rounded-2xl shadow-sm border p-6 sticky top-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Information</h3>
              <div className="space-y-4">
                {exam.examDate && (
                  <div>
                    <span className="text-sm font-medium text-gray-500">Exam Date</span>
                    <p className="text-base font-semibold text-gray-900">
                      {formatExamDate(exam.examDate)}
                    </p>
                  </div>
                )}
                {coursesOffered.length > 0 && (
                  <div>
                    <span className="text-sm font-medium text-gray-500">Courses Offered</span>
                    <ul className="list-disc pl-5 mt-1">
                      {coursesOffered.map((course, idx) => (
                        <li key={idx} className="text-base text-gray-900">{course}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-6 space-y-3">
                {exam.applicationLink && (
                  <a
                    href={exam.applicationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full bg-red-700 text-white text-center px-4 py-3 rounded-lg font-semibold hover:bg-red-800 transition"
                  >
                    Apply Now
                  </a>
                )}
                <button className="block w-full border-2 border-red-700 text-red-700 text-center px-4 py-3 rounded-lg font-semibold hover:bg-red-50 transition">
                  Get Updates
                </button>
                {exam.officialWebsite && (
                  <a
                    href={exam.officialWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full text-center text-red-700 hover:underline text-sm font-medium"
                  >
                    Visit Official Website
                  </a>
                )}
              </div>
            </div>

            {/* Contact Information */}
            {exam.contactInfo && (
              <div className="bg-white rounded-2xl shadow-sm border p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
                {renderValue(exam.contactInfo)}
              </div>
            )}
          </div>
        </div>

        {/* Back Button */}
        <div className="mt-8">
          <button
            onClick={() => router.back()}
            className="text-red-700 hover:underline font-medium"
          >
            ← Back to Exams
          </button>
        </div>
      </div>

      <Footer />
    </main>
  );
}

