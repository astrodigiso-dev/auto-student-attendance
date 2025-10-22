import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, Users, TrendingUp, Clock } from "lucide-react";

export default function AttendancePage() {
  return (
    <div className="@container/main flex flex-1 flex-col gap-2">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        {/* Header */}
        <div className="px-4 lg:px-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Attendance Management</h1>
              <p className="text-muted-foreground">
                Monitor and manage student attendance across all classes and time periods.
              </p>
            </div>
            <div className="flex gap-2">
              <Button asChild>
                <Link href="/dashboard/attendance/daily">Daily Report</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/dashboard/attendance/monthly">Monthly Report</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/dashboard/attendance/semester">Semester Report</Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Quick Stats Cards */}
        <div className="px-4 lg:px-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Today's Attendance</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">85%</div>
                <p className="text-xs text-muted-foreground">
                  +2% from yesterday
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Present Today</CardTitle>
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">234</div>
                <p className="text-xs text-muted-foreground">
                  out of 275 students
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Late Arrivals</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">12</div>
                <p className="text-xs text-muted-foreground">
                  -3% from average
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Monthly Trend</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">88%</div>
                <p className="text-xs text-muted-foreground">
                  average attendance
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="px-4 lg:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Quick Access */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Reports</CardTitle>
                <CardDescription>
                  Access commonly used attendance reports
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Button variant="outline" className="justify-start" asChild>
                    <Link href="/dashboard/attendance/daily">
                      <CalendarDays className="mr-2 h-4 w-4" />
                      Today's Attendance
                    </Link>
                  </Button>
                  <Button variant="outline" className="justify-start" asChild>
                    <Link href="/dashboard/attendance/monthly?year=2024&month=10">
                      <TrendingUp className="mr-2 h-4 w-4" />
                      This Month
                    </Link>
                  </Button>
                  <Button variant="outline" className="justify-start" asChild>
                    <Link href="/dashboard/attendance/semester">
                      <Users className="mr-2 h-4 w-4" />
                      Current Semester
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>
                  Latest attendance scans and updates
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium">John Doe - Check In</p>
                      <p className="text-xs text-muted-foreground">
                        Class XII IPA 1 • 2 minutes ago
                      </p>
                    </div>
                    <Badge variant="secondary">On Time</Badge>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium">Jane Smith - Check In</p>
                      <p className="text-xs text-muted-foreground">
                        Class XI IPS 2 • 5 minutes ago
                      </p>
                    </div>
                    <Badge variant="outline">Late</Badge>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium">Mike Johnson - Check Out</p>
                      <p className="text-xs text-muted-foreground">
                        Class XII IPA 3 • 10 minutes ago
                      </p>
                    </div>
                    <Badge variant="secondary">Early</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Class Overview */}
        <div className="px-4 lg:px-6">
          <Card>
            <CardHeader>
              <CardTitle>Class Overview</CardTitle>
              <CardDescription>
                Today's attendance status by class
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
                {[
                  { name: "XII IPA 1", present: 28, total: 30, percentage: 93 },
                  { name: "XII IPA 2", present: 25, total: 29, percentage: 86 },
                  { name: "XII IPS 1", present: 22, total: 27, percentage: 81 },
                  { name: "XII IPS 2", present: 26, total: 28, percentage: 93 },
                  { name: "XI IPA 1", present: 24, total: 31, percentage: 77 },
                  { name: "XI IPA 2", present: 29, total: 32, percentage: 91 },
                  { name: "XI IPS 1", present: 27, total: 30, percentage: 90 },
                  { name: "XI IPS 2", present: 23, total: 28, percentage: 82 },
                ].map((classData) => (
                  <div key={classData.name} className="flex items-center space-x-3 rounded-lg border p-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium">{classData.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {classData.present}/{classData.total} students
                      </p>
                    </div>
                    <Badge
                      variant={classData.percentage >= 90 ? "default" :
                              classData.percentage >= 80 ? "secondary" : "destructive"}
                    >
                      {classData.percentage}%
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}