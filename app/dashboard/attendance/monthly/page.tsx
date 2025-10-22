"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar, Download, Filter, Users, Clock, TrendingUp, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface StudentMonthlyData {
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
    totalAbsentDays: number;
    attendanceGrade: string;
    isEligibleForFinalExam: boolean;
    warningLevel: string;
  };
}

interface OverallStats {
  totalStudents: number;
  totalSchoolDays: number;
  averageAttendancePercentage: number;
  totalPresentDays: number;
  totalAbsentDays: number;
  totalLateDays: number;
  totalHalfDays: number;
}

interface MonthlyTrend {
  date: string;
  present: number;
  absent: number;
  attendancePercentage: number;
}

export default function MonthlyAttendancePage() {
  const [attendanceData, setAttendanceData] = useState<StudentMonthlyData[]>([]);
  const [overallStats, setOverallStats] = useState<OverallStats | null>(null);
  const [monthlyTrend, setMonthlyTrend] = useState<MonthlyTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [selectedMonth, setSelectedMonth] = useState((new Date().getMonth() + 1).toString());
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedGrade, setSelectedGrade] = useState<string>("");

  // Fetch monthly attendance data
  const fetchAttendanceData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        year: selectedYear,
        month: selectedMonth,
        ...(selectedClass && { classId: selectedClass }),
        ...(selectedGrade && { gradeLevel: selectedGrade }),
      });

      const response = await fetch(`/api/reports/monthly?${params}`);
      if (!response.ok) throw new Error("Failed to fetch attendance data");

      const data = await response.json();
      setAttendanceData(data.data.students);
      setOverallStats(data.data.overallStatistics);
      setMonthlyTrend(data.data.monthlyTrend);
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
        year: selectedYear,
        month: selectedMonth,
        export: "csv",
        ...(selectedClass && { classId: selectedClass }),
        ...(selectedGrade && { gradeLevel: selectedGrade }),
      });

      const response = await fetch(`/api/reports/monthly?${params}`);
      if (!response.ok) throw new Error("Failed to export data");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance_report_${selectedYear}_${selectedMonth.padStart(2, '0')}.csv`;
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
  }, [selectedYear, selectedMonth, selectedClass, selectedGrade]);

  const getGradeBadge = (grade: string, percentage: number) => {
    const color = percentage >= 90 ? "default" :
                  percentage >= 80 ? "secondary" :
                  percentage >= 70 ? "outline" : "destructive";

    return (
      <Badge variant={color}>
        {grade} ({percentage}%)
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

    return (
      <Badge variant={variants[level] || "outline"}>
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

  const monthName = format(new Date(parseInt(selectedYear), parseInt(selectedMonth) - 1), "MMMM yyyy");

  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Header */}
        <div className="px-4 lg:px-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Monthly Attendance Report</h1>
              <p className="text-muted-foreground">
                Comprehensive monthly attendance analysis and student performance tracking.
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
                  <label className="text-sm font-medium">Year</label>
                  <Select value={selectedYear} onValueChange={setSelectedYear}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[2023, 2024, 2025].map(year => (
                        <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-40">
                  <label className="text-sm font-medium">Month</label>
                  <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">January</SelectItem>
                      <SelectItem value="2">February</SelectItem>
                      <SelectItem value="3">March</SelectItem>
                      <SelectItem value="4">April</SelectItem>
                      <SelectItem value="5">May</SelectItem>
                      <SelectItem value="6">June</SelectItem>
                      <SelectItem value="7">July</SelectItem>
                      <SelectItem value="8">August</SelectItem>
                      <SelectItem value="9">September</SelectItem>
                      <SelectItem value="10">October</SelectItem>
                      <SelectItem value="11">November</SelectItem>
                      <SelectItem value="12">December</SelectItem>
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

        {/* Statistics Overview */}
        {overallStats && (
          <div className="px-4 lg:px-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
                  <CardTitle className="text-sm font-medium">Total Present Days</CardTitle>
                  <Users className="h-4 w-4 text-green-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">{overallStats.totalPresentDays}</div>
                  <p className="text-xs text-muted-foreground">
                    Across all students
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Absent Days</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">{overallStats.totalAbsentDays}</div>
                  <p className="text-xs text-muted-foreground">
                    {Math.round((overallStats.totalAbsentDays / (overallStats.totalPresentDays + overallStats.totalAbsentDays)) * 100)}% absence rate
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Monthly Trend Chart */}
        {monthlyTrend.length > 0 && (
          <div className="px-4 lg:px-6">
            <Card>
              <CardHeader>
                <CardTitle>Daily Attendance Trend - {monthName}</CardTitle>
                <CardDescription>
                  Daily attendance percentage throughout the month
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 flex items-end gap-1">
                  {monthlyTrend.map((day, index) => (
                    <div
                      key={index}
                      className="flex-1 bg-primary/20 hover:bg-primary/30 transition-colors relative group"
                      style={{ height: `${(day.attendancePercentage / 100) * 100}%` }}
                      title={`${format(new Date(day.date), "MMM d")}: ${day.attendancePercentage}%`}
                    >
                      <div className="absolute bottom-0 left-0 right-0 bg-primary opacity-0 group-hover:opacity-100 transition-opacity p-1 text-xs text-white text-center">
                        {day.attendancePercentage}%
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>Start of month</span>
                  <span>{monthName}</span>
                  <span>End of month</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Student Performance Table */}
        <div className="px-4 lg:px-6">
          <Card>
            <CardHeader>
              <CardTitle>Student Performance Summary</CardTitle>
              <CardDescription>
                Individual student attendance performance for {monthName}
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
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {attendanceData.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No attendance data found for the selected period.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}