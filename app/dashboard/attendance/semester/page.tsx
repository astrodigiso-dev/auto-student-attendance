"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar, Download, Filter, Users, Clock, TrendingUp, AlertTriangle, Award } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface StudentSemesterData {
  id: number;
  studentNumber: string;
  name: string;
  className: string;
  gradeLevel: number;
  statistics: {
    totalSchoolDays: number;
    totalDays: number;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    halfDayDays: number;
    attendancePercentage: number;
    averageMinutes: number;
    attendanceGrade: string;
    isEligibleForFinalExam: boolean;
    warningLevel: string;
  };
  monthlyBreakdown: Array<{
    month: string;
    records: any[];
    stats: {
      presentDays: number;
      absentDays: number;
      lateDays: number;
      halfDayDays: number;
    };
    schoolDays: number;
  }>;
}

interface OverallStats {
  totalStudents: number;
  totalSchoolDays: number;
  averageAttendancePercentage: number;
  totalPresentDays: number;
  totalAbsentDays: number;
  totalLateDays: number;
  totalHalfDays: number;
  studentsEligibleForFinalExam: number;
  studentsNeedingAttention: number;
  excellentAttendanceStudents: number;
}

interface SemesterTrend {
  month: string;
  present: number;
  absent: number;
  attendancePercentage: number;
}

export default function SemesterAttendancePage() {
  const [attendanceData, setAttendanceData] = useState<StudentSemesterData[]>([]);
  const [overallStats, setOverallStats] = useState<OverallStats | null>(null);
  const [semesterTrend, setSemesterTrend] = useState<SemesterTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSemester, setSelectedSemester] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedGrade, setSelectedGrade] = useState<string>("");

  // Generate year options (current year ± 2)
  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

  // Fetch semester attendance data
  const fetchAttendanceData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        ...(selectedSemester && { semester: selectedSemester }),
        ...(selectedYear && { academicYear: selectedYear }),
        ...(selectedClass && { classId: selectedClass }),
        ...(selectedGrade && { gradeLevel: selectedGrade }),
      });

      const response = await fetch(`/api/reports/semester?${params}`);
      if (!response.ok) throw new Error("Failed to fetch attendance data");

      const data = await response.json();
      setAttendanceData(data.data.students);
      setOverallStats(data.data.overallStatistics);
      setSemesterTrend(data.data.semesterTrend);
    } catch (error) {
      console.error("Error fetching attendance data:", error);
      toast.error("Failed to load attendance data");
    } finally {
      setLoading(false);
    }
  };

  // Export to CSV
  const exportToCSV = async () => {
    try {
      const params = new URLSearchParams({
        ...(selectedSemester && { semester: selectedSemester }),
        ...(selectedYear && { academicYear: selectedYear }),
        export: "csv",
        ...(selectedClass && { classId: selectedClass }),
        ...(selectedGrade && { gradeLevel: selectedGrade }),
      });

      const response = await fetch(`/api/reports/semester?${params}`);
      if (!response.ok) throw new Error("Failed to export data");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const semesterName = selectedSemester === "1" ? "Semester_1" : "Semester_2";
      a.download = `semester_report_${selectedYear || currentYear}_${semesterName}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Report exported successfully");
    } catch (error) {
      console.error("Error exporting data:", error);
      toast.error("Failed to export report");
    }
  };

  useEffect(() => {
    fetchAttendanceData();
  }, [selectedSemester, selectedYear, selectedClass, selectedGrade]);

  const getGradeBadge = (grade: string, percentage: number) => {
    const color = percentage >= 95 ? "default" :
                  percentage >= 90 ? "secondary" :
                  percentage >= 85 ? "outline" : "destructive";

    return (
      <Badge variant={color}>
        Grade {grade} ({percentage}%)
      </Badge>
    );
  };

  const getWarningBadge = (level: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      good: "default",
      attention: "secondary",
      warning: "outline",
      critical: "destructive"
    };

    const colors: Record<string, string> = {
      good: "text-green-600",
      attention: "text-yellow-600",
      warning: "text-orange-600",
      critical: "text-red-600"
    };

    return (
      <Badge variant={variants[level] || "outline"} className={colors[level]}>
        {level.charAt(0).toUpperCase() + level.slice(1)}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  const semesterName = selectedSemester === "1" ? "Semester 1" :
                      selectedSemester === "2" ? "Semester 2" : "Current Semester";

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Header */}
        <div className="px-4 lg:px-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Semester Attendance Report</h1>
              <p className="text-muted-foreground">
                Comprehensive semester attendance analysis with monthly breakdowns and academic eligibility tracking.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={exportToCSV}>
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="px-4 lg:px-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Filters
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-4">
                <div className="flex-1 min-w-40">
                  <label className="text-sm font-medium">Semester</label>
                  <Select value={selectedSemester} onValueChange={setSelectedSemester}>
                    <SelectTrigger>
                      <SelectValue placeholder="Current Semester" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Current Semester</SelectItem>
                      <SelectItem value="1">Semester 1</SelectItem>
                      <SelectItem value="2">Semester 2</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-40">
                  <label className="text-sm font-medium">Academic Year</label>
                  <Select value={selectedYear} onValueChange={setSelectedYear}>
                    <SelectTrigger>
                      <SelectValue placeholder="Auto-detect" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Auto-detect</SelectItem>
                      {yearOptions.map(year => (
                        <SelectItem key={year} value={year.toString()}>
                          {year}/{year + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-48">
                  <label className="text-sm font-medium">Class</label>
                  <Select value={selectedClass} onValueChange={setSelectedClass}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Classes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All Classes</SelectItem>
                      <SelectItem value="1">Class 1</SelectItem>
                      <SelectItem value="2">Class 2</SelectItem>
                      <SelectItem value="3">Class 3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-48">
                  <label className="text-sm font-medium">Grade Level</label>
                  <Select value={selectedGrade} onValueChange={setSelectedGrade}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Grades" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All Grades</SelectItem>
                      <SelectItem value="10">Grade 10</SelectItem>
                      <SelectItem value="11">Grade 11</SelectItem>
                      <SelectItem value="12">Grade 12</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Key Performance Indicators */}
        {overallStats && (
          <div className="px-4 lg:px-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{overallStats.totalStudents}</div>
                  <p className="text-xs text-muted-foreground">
                    {overallStats.totalSchoolDays} school days
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Average Attendance</CardTitle>
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">{overallStats.averageAttendancePercentage}%</div>
                  <p className="text-xs text-muted-foreground">
                    {overallStats.averageAttendancePercentage >= 90 ? "Excellent" :
                     overallStats.averageAttendancePercentage >= 80 ? "Good" : "Needs Improvement"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Final Exam Eligible</CardTitle>
                  <Award className="h-4 w-4 text-green-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">{overallStats.studentsEligibleForFinalExam}</div>
                  <p className="text-xs text-muted-foreground">
                    {Math.round((overallStats.studentsEligibleForFinalExam / overallStats.totalStudents) * 100)}% of students
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Need Attention</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-yellow-600">{overallStats.studentsNeedingAttention}</div>
                  <p className="text-xs text-muted-foreground">
                    {Math.round((overallStats.studentsNeedingAttention / overallStats.totalStudents) * 100)}% require monitoring
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Excellent Attendance</CardTitle>
                  <Award className="h-4 w-4 text-purple-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-purple-600">{overallStats.excellentAttendanceStudents}</div>
                  <p className="text-xs text-muted-foreground">
                    Grade A students (95%+)
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Semester Trend Chart */}
        {semesterTrend.length > 0 && (
          <div className="px-4 lg:px-6">
            <Card>
              <CardHeader>
                <CardTitle>Monthly Trend - {semesterName}</CardTitle>
                <CardDescription>
                  Attendance percentage trends throughout the semester
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 flex items-end gap-2">
                  {semesterTrend.map((month, index) => (
                    <div
                      key={index}
                      className="flex-1 bg-primary/20 hover:bg-primary/30 transition-colors relative group"
                      style={{ height: `${(month.attendancePercentage / 100) * 100}%` }}
                      title={`${month.month}: ${month.attendancePercentage}% attendance`}
                    >
                      <div className="absolute bottom-0 left-0 right-0 bg-primary opacity-0 group-hover:opacity-100 transition-opacity p-1 text-xs text-white text-center">
                        {month.attendancePercentage}%
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>Start of {semesterName}</span>
                  <span>{semesterName}</span>
                  <span>End of {semesterName}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Student Performance Table */}
        <div className="px-4 lg:px-6">
          <Card>
            <CardHeader>
              <CardTitle>Student Semester Performance</CardTitle>
              <CardDescription>
                Comprehensive attendance performance with monthly breakdowns for {semesterName}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>School Days</TableHead>
                    <TableHead>Present</TableHead>
                    <TableHead>Absent</TableHead>
                    <TableHead>Late</TableHead>
                    <TableHead>Attendance</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Final Exam</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Monthly Breakdown</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendanceData.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-mono">{student.studentNumber}</TableCell>
                      <TableCell className="font-medium">{student.name}</TableCell>
                      <TableCell>{student.className || "N/A"}</TableCell>
                      <TableCell>{student.statistics.totalSchoolDays}</TableCell>
                      <TableCell className="text-green-600">{student.statistics.presentDays}</TableCell>
                      <TableCell className="text-red-600">{student.statistics.absentDays}</TableCell>
                      <TableCell className="text-yellow-600">{student.statistics.lateDays}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-12 bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-blue-600 h-2 rounded-full"
                              style={{ width: `${student.statistics.attendancePercentage}%` }}
                            />
                          </div>
                          <span className="text-sm">{student.statistics.attendancePercentage}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getGradeBadge(student.statistics.attendanceGrade, student.statistics.attendancePercentage)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={student.statistics.isEligibleForFinalExam ? "default" : "destructive"}>
                          {student.statistics.isEligibleForFinalExam ? "Eligible" : "Not Eligible"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {getWarningBadge(student.statistics.warningLevel)}
                      </TableCell>
                      <TableCell>
                        <div className="text-xs space-y-1">
                          {student.monthlyBreakdown.map((month, idx) => (
                            <div key={idx} className="flex items-center gap-1">
                              <span className="font-medium">{month.month}:</span>
                              <Badge variant={month.stats.presentDays > month.schoolDays * 0.8 ? "default" : "outline"} className="text-xs">
                                {Math.round((month.stats.presentDays / month.schoolDays) * 100)}%
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {attendanceData.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No attendance data found for the selected semester.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}