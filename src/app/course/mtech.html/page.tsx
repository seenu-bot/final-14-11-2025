"use client";

import { useEffect, useState } from "react";
import { doc, getDoc, collection, addDoc, serverTimestamp, getDocs, query } from "firebase/firestore";
import { db } from "@/firebase/firebase";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Image from "next/image";

const MTECH_COURSE_ID = "G5QQwPeEHojoSE7QQyLj";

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
  levels: string[];
};

const getValidImageUrl = (images?: string[]) => {
  if (!Array.isArray(images)) return undefined;
  for (const img of images) {
    if (!img) continue;
    try {
      const parsed = new URL(img);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      continue;
    }
  }
  return undefined;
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
    eligibility: data.eligibility || data.criteria,
    applicationLink: data.applicationLink || data.applyUrl || data.url,
    courses: splitToArray(
      data.courses || data.course || data.eligibleCourses || data.courseName
    ),
    levels: splitToArray(
      data.academicLevels || data.academicLevel || data.level || data.levels
    ),
  };
};

const normalizeString = (str: string): string => {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
};

const matchesCourse = (scholarship: Scholarship, courseName?: string, courseLevel?: string): boolean => {
  const normalizedCourseName = courseName ? normalizeString(courseName) : "";
  const normalizedCourseLevel = courseLevel ? normalizeString(courseLevel) : "";
  
  // Check if course name matches any scholarship course
  const courseMatch = scholarship.courses.some((schCourse) => {
    const normalized = normalizeString(schCourse);
    return (
      normalized.includes("mtech") ||
      normalized.includes("m.tech") ||
      normalized.includes("m.e") ||
      normalized.includes("master") ||
      normalized.includes("engineering") ||
      normalizedCourseName.includes(normalized) ||
      normalized.includes(normalizedCourseName)
    );
  });
  
  // Check if course level matches
  const levelMatch = scholarship.levels.some((schLevel) => {
    const normalized = normalizeString(schLevel);
    return (
      normalized.includes("postgraduate") ||
      normalized.includes("pg") ||
      normalized.includes("master") ||
      normalizedCourseLevel.includes(normalized) ||
      normalized.includes(normalizedCourseLevel)
    );
  });
  
  // Match if either course name or level matches, or if no filters specified (show all)
  return courseMatch || levelMatch || (scholarship.courses.length === 0 && scholarship.levels.length === 0);
};

export default function MTechCoursePage() {
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState<string>("");
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);

  const fetchCourseDetails = async () => {
    try {
      const docRef = doc(db, "courses", MTECH_COURSE_ID);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setCourse({ id: docSnap.id, ...docSnap.data() });
      } else {
        console.warn("Course not found");
      }
    } catch (error) {
      console.error("Error fetching course:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "courses", MTECH_COURSE_ID, "comments"));
      const list = querySnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setComments(list);
    } catch (err) {
      console.error("Error fetching comments:", err);
    }
  };

  const fetchScholarships = async (courseName?: string, courseLevel?: string) => {
    try {
      const q = query(collection(db, "scholarships"));
      const querySnapshot = await getDocs(q);
      const allScholarships = querySnapshot.docs.map(mapDocToScholarship);
      
      // Filter scholarships that match the M.Tech course
      const matchedScholarships = allScholarships.filter((scholarship) =>
        matchesCourse(scholarship, courseName, courseLevel)
      );
      
      setScholarships(matchedScholarships);
    } catch (err) {
      console.error("Error fetching scholarships:", err);
    }
  };

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await addDoc(collection(db, "courses", MTECH_COURSE_ID, "comments"), {
        text: newComment,
        createdAt: serverTimestamp(),
      });
      setNewComment("");
      fetchComments();
    } catch (err) {
      console.error("Error adding comment:", err);
    }
  };

  useEffect(() => {
    fetchCourseDetails();
    fetchComments();
  }, []);

  useEffect(() => {
    if (course) {
      fetchScholarships(course.courseName, course.courseLevel);
    }
  }, [course]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gray-50">
        <div className="w-10 h-10 border-4 border-red-700 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center text-center">
        <h1 className="text-2xl font-semibold text-gray-800">Course Not Found</h1>
        <a href="/courses" className="text-red-700 hover:underline mt-3">
          Go back to courses
        </a>
      </div>
    );
  }

  const coverImage = getValidImageUrl(course.media?.images);

  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <div className="container mx-auto px-4 py-10">
        {/* Breadcrumb */}
        <nav className="text-sm mb-4 text-gray-500">
          <a href="/" className="hover:underline text-red-700">Home</a> /{" "}
          <a href="/courses" className="hover:underline text-red-700">Courses</a> /{" "}
          <span>{course.courseName}</span>
        </nav>

        {/* Header */}
        <div className="bg-white shadow-md rounded-2xl p-6 border border-gray-200 mb-10">
          <div className="flex flex-col md:flex-row md:justify-between md:items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-800">{course.courseName}</h1>
              <p className="text-gray-600 mt-1">
                {course.courseLevel || "N/A"} • Duration: {course.duration || "N/A"}
              </p>
              <p className="text-gray-500 text-sm mt-1">
                Last Updated:{" "}
                {course.lastUpdated
                  ? new Date(course.lastUpdated.seconds * 1000).toLocaleDateString()
                  : course.publishDate}
              </p>
            </div>
            {coverImage && (
              <div className="w-40 h-28 relative mt-4 md:mt-0">
                <Image
                  src={coverImage}
                  alt={course.courseName || "Course Image"}
                  fill
                  className="object-cover rounded-lg"
                  sizes="(max-width: 768px) 100vw, 200px"
                  priority={false}
                />
              </div>
            )}
          </div>
        </div>

        {/* Highlights */}
        {course.highlights && (
          <section className="mb-10">
            <h2 className="text-2xl font-semibold mb-4 text-gray-800">Course Highlights</h2>
            <ul className="list-disc pl-5 space-y-1 text-gray-700">
              {course.highlights.map((item: string, i: number) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Overview */}
        <section className="grid md:grid-cols-2 gap-8 mb-10">
          <div className="bg-white p-6 rounded-2xl shadow-sm border">
            <h2 className="text-xl font-semibold mb-3 text-gray-800">Overview</h2>
            <p className="text-gray-600 leading-relaxed">{course.notes}</p>
            <div className="mt-5 space-y-2 text-gray-700">
              <p><strong>Eligibility:</strong> {course.eligibility}</p>
              <p><strong>Average Fee:</strong> {course.averageFee}</p>
              <p><strong>Average Salary:</strong> {course.averageSalary}</p>
            </div>
          </div>

          {/* Admission & Scholarships */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border">
            <h2 className="text-xl font-semibold mb-3 text-gray-800">Admission & Scholarships</h2>
            <p className="text-gray-600 mb-3">{course.admissionProcess}</p>
            <h3 className="font-medium text-gray-800 mb-3">Scholarships Available:</h3>
            {scholarships.length > 0 ? (
              <div className="space-y-4">
                {scholarships.map((scholarship) => (
                  <div key={scholarship.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition">
                    <h4 className="font-semibold text-gray-900 mb-2">{scholarship.title}</h4>
                    {scholarship.provider && (
                      <p className="text-sm text-gray-600 mb-1">
                        <span className="font-medium">Provider:</span> {scholarship.provider}
                      </p>
                    )}
                    {scholarship.amount && (
                      <p className="text-sm text-gray-600 mb-1">
                        <span className="font-medium">Amount:</span> {scholarship.amount}
                      </p>
                    )}
                    {scholarship.deadline && (
                      <p className="text-sm text-gray-600 mb-1">
                        <span className="font-medium">Deadline:</span> {scholarship.deadline}
                      </p>
                    )}
                    {scholarship.description && (
                      <p className="text-sm text-gray-700 mt-2 mb-2">{scholarship.description}</p>
                    )}
                    {scholarship.eligibility && (
                      <p className="text-xs text-gray-600 mb-2">
                        <span className="font-medium">Eligibility:</span> {scholarship.eligibility}
                      </p>
                    )}
                    {scholarship.applicationLink && (
                      <a
                        href={scholarship.applicationLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-sm text-red-700 hover:underline font-medium"
                      >
                        Apply Now →
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">No scholarships available at the moment.</p>
            )}
          </div>
        </section>

        {/* Syllabus */}
        <section className="mb-10">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">Semester-wise Syllabus</h2>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
            {Object.entries(course.syllabus || {}).map(([sem, subjects]: [string, any]) => (
              <div key={sem} className="bg-white p-4 rounded-lg shadow-sm border">
                <h3 className="font-medium text-gray-800 mb-2 capitalize">{sem}</h3>
                <ul className="list-disc pl-4 text-gray-700 text-sm space-y-1">
                  {(subjects as string[]).map((sub: string, i: number) => (
                    <li key={i}>{sub}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Job Profiles */}
        <section className="mb-10">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">Top Job Profiles</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {course.jobProfiles?.map((job: any, i: number) => (
              <div key={i} className="bg-white p-5 rounded-lg shadow-sm border">
                <h3 className="font-medium text-gray-800">{job.title}</h3>
                <p className="text-sm text-gray-600 mt-1">{job.description}</p>
                <p className="text-red-700 mt-2 font-semibold">{job.avgSalary}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Top Recruiters */}
        {course.topRecruiters && (
          <section className="mb-10">
            <h2 className="text-2xl font-semibold mb-4 text-gray-800">Top Recruiters</h2>
            <div className="flex flex-wrap gap-3">
              {course.topRecruiters.map((r: string, i: number) => (
                <span
                  key={i}
                  className="bg-white border border-gray-200 shadow-sm px-4 py-2 rounded-full text-sm text-gray-700"
                >
                  {r}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Media Section */}
        {course.media?.videos?.length > 0 && (
          <section className="mb-10">
            <h2 className="text-2xl font-semibold mb-4 text-gray-800">Videos</h2>
            <div className="grid md:grid-cols-2 gap-6">
              {course.media.videos.map((video: string, i: number) => (
                <iframe
                  key={i}
                  src={video.replace("watch?v=", "embed/")}
                  className="w-full h-64 rounded-xl border border-gray-200"
                  allowFullScreen
                ></iframe>
              ))}
            </div>
          </section>
        )}

        {/* Comment Section */}
        <section className="bg-white border rounded-2xl shadow-sm p-6 mt-10">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">User Comments</h2>

          {comments.length > 0 ? (
            <ul className="space-y-3">
              {comments.map((c) => (
                <li
                  key={c.id}
                  className="border-b pb-2 text-gray-700 text-sm flex justify-between"
                >
                  <span>{c.text}</span>
                  <span className="text-gray-400 text-xs">
                    {c.createdAt?.seconds
                      ? new Date(c.createdAt.seconds * 1000).toLocaleString()
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-500 text-sm">No comments yet.</p>
          )}

          <form onSubmit={addComment} className="mt-6 flex gap-3">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add your comment..."
              className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:border-red-700"
            />
            <button
              type="submit"
              className="bg-red-700 text-white px-5 py-2 rounded-lg hover:bg-red-800 transition"
            >
              Post
            </button>
          </form>
        </section>

        {/* CTA */}
        <div className="flex justify-end gap-4 mt-8">
          <a
            href={course.exploreLink || "#"}
            target="_blank"
            className="bg-red-700 text-white px-5 py-2 rounded-lg hover:bg-red-800 transition"
          >
            Explore Colleges
          </a>
          <a
            href="/course"
            className="border border-red-700 text-red-700 px-5 py-2 rounded-lg hover:bg-red-700 hover:text-white transition"
          >
            Back to Courses
          </a>
        </div>
      </div>

      <Footer />
    </main>
  );
}
