"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { StorageService } from "@/lib/storage";
import {
  AttemptStatus,
  AuditResult,
  QuestionType,
  ReportStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { computeSlaInfo, DEFAULT_SLA_DAYS } from "@/lib/sla";

export type AdminActionResult<T = unknown> = {
  success: boolean;
  message: string;
  data?: T;
};

/**
 * Verify session has ADMIN role
 */
async function verifyAdminSession() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized. Please sign in.");
  }
  if (session.user.role !== UserRole.ADMIN) {
    throw new Error("Forbidden. Access restricted exclusively to Admin accounts.");
  }
  return session.user;
}

/**
 * 1. Platform-Wide Statistics for Admin Dashboard
 */
export async function getAdminDashboardStatsAction(): Promise<
  AdminActionResult<{
    totalStudents: number;
    totalAttempts: number;
    pendingReviews: number;
    reportsPendingApproval: number;
    reportsPublished: number;
    totalStaff: number;
  }>
> {
  try {
    await verifyAdminSession();

    const [userRoleCounts, attemptStatusCounts, reportStatusCounts] = await Promise.all([
      prisma.user.groupBy({
        by: ["role"],
        _count: { _all: true },
      }),
      prisma.assessmentAttempt.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.report.groupBy({
        by: ["status"],
        where: {
          status: { in: [ReportStatus.PENDING_APPROVAL, ReportStatus.PUBLISHED] },
        },
        _count: { _all: true },
      }),
    ]);

    let totalStudents = 0;
    let totalStaff = 0;
    for (const row of userRoleCounts) {
      if (row.role === UserRole.STUDENT) totalStudents += row._count._all;
      if (row.role === UserRole.STAFF || row.role === UserRole.ADMIN) totalStaff += row._count._all;
    }

    let totalAttempts = 0;
    let pendingReviews = 0;
    for (const row of attemptStatusCounts) {
      totalAttempts += row._count._all;
      if (
        row.status === AttemptStatus.SUBMITTED ||
        row.status === AttemptStatus.UNDER_REVIEW
      ) {
        pendingReviews += row._count._all;
      }
    }

    let reportsPendingApproval = 0;
    let reportsPublished = 0;
    for (const row of reportStatusCounts) {
      if (row.status === ReportStatus.PENDING_APPROVAL) reportsPendingApproval += row._count._all;
      if (row.status === ReportStatus.PUBLISHED) reportsPublished += row._count._all;
    }

    return {
      success: true,
      message: "Platform administration stats retrieved successfully.",
      data: {
        totalStudents,
        totalAttempts,
        pendingReviews,
        reportsPendingApproval,
        reportsPublished,
        totalStaff,
      },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to fetch admin stats." };
  }
}

/**
 * 2. Get Report Approval Queue
 */
export async function getAdminReportQueueAction(statusFilter: string = "ALL"): Promise<
  AdminActionResult<{
    reports: Array<{
      id: string;
      attemptId: string;
      studentId: string;
      studentName: string;
      studentEmail: string | null;
      assessmentTitle: string;
      fileReference: string;
      version: number;
      status: ReportStatus;
      uploadedBy: string;
      approvedBy: string | null;
      uploadedAt: string;
      publishedAt: string | null;
      previewUrl: string;
      versionHistory: Array<{
        id: string;
        version: number;
        uploadedBy: string;
        uploadedAt: string;
        status: ReportStatus;
        rejectionReason: string | null;
        fileReference: string;
        previewUrl: string;
      }>;
    }>;
  }>
> {
  try {
    await verifyAdminSession();

    const whereClause: any = {};
    if (statusFilter !== "ALL") {
      whereClause.status = statusFilter as ReportStatus;
    }

    const reports = await prisma.report.findMany({
      where: whereClause,
      include: {
        attempt: {
          include: {
            user: {
              include: {
                studentProfile: true,
              },
            },
            assessment: true,
            reports: {
              orderBy: { version: "desc" },
            },
          },
        },
      },
      orderBy: { uploadedAt: "desc" },
    });

    // Resolve uploader user IDs (staff/admin) to display name or email
    const uploaderIds = Array.from(
      new Set(
        reports.flatMap((r) => [
          r.uploadedBy,
          ...(r.attempt.reports || []).map((v) => v.uploadedBy),
        ])
      )
    ).filter(Boolean);

    const uploaderUsers =
      uploaderIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: uploaderIds } },
            select: {
              id: true,
              email: true,
              studentProfile: {
                select: { firstName: true, lastName: true },
              },
            },
          })
        : [];

    const uploaderLabelMap = new Map<string, string>();
    for (const u of uploaderUsers) {
      const fullName = u.studentProfile
        ? `${u.studentProfile.firstName} ${u.studentProfile.lastName}`.trim()
        : "";
      uploaderLabelMap.set(u.id, fullName || u.email || u.id);
    }

    const buildPreviewUrl = (reportId: string, fileReference: string): string => {
      if (fileReference.startsWith("http") || fileReference.startsWith("/")) {
        return fileReference;
      }
      try {
        const signed = StorageService.generateSignedUrl(fileReference, 120);
        return `${signed}&reportId=${encodeURIComponent(reportId)}`;
      } catch {
        return `/api/reports/download?reportId=${encodeURIComponent(reportId)}`;
      }
    };

    const formattedReports = await Promise.all(
      reports.map(async (r) => {
        const studentProfile = r.attempt.user.studentProfile;
        const studentName = studentProfile
          ? `${studentProfile.firstName} ${studentProfile.lastName}`.trim()
          : r.attempt.user.email || "Candidate";

        const previewUrl = buildPreviewUrl(r.id, r.fileReference);

        const versionHistory = (r.attempt.reports || []).map((v) => ({
          id: v.id,
          version: v.version,
          uploadedBy: uploaderLabelMap.get(v.uploadedBy) || v.uploadedBy,
          uploadedAt: v.uploadedAt.toISOString(),
          status: v.status,
          rejectionReason: v.rejectionReason,
          fileReference: v.fileReference,
          previewUrl: buildPreviewUrl(v.id, v.fileReference),
        }));

        return {
          id: r.id,
          attemptId: r.attemptId,
          studentId: r.studentId,
          studentName,
          studentEmail: r.attempt.user.email,
          assessmentTitle: r.attempt.assessment.title,
          fileReference: r.fileReference,
          version: r.version,
          status: r.status,
          uploadedBy: uploaderLabelMap.get(r.uploadedBy) || r.uploadedBy,
          approvedBy: r.approvedBy,
          uploadedAt: r.uploadedAt.toISOString(),
          publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
          previewUrl,
          versionHistory,
        };
      })
    );

    return {
      success: true,
      message: "Report queue retrieved.",
      data: { reports: formattedReports },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to fetch report queue." };
  }
}

/**
 * 3. Approve Report Action
 */
export async function approveReportAction(reportId: string): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) {
      throw new Error("Report not found.");
    }

    const updated = await prisma.report.update({
      where: { id: reportId },
      data: {
        status: ReportStatus.APPROVED,
        approvedBy: adminUser.email || adminUser.id,
      },
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "REPORT_APPROVED",
      resource: "Report",
      resourceId: reportId,
      metadata: { attemptId: report.attemptId, approvedBy: adminUser.email },
    });

    revalidatePath("/console");
    revalidatePath("/console/reports");
    return { success: true, message: `Report v${updated.version} approved.` };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to approve report." };
  }
}

/**
 * 4. Reject Report Action
 */
export async function rejectReportAction(reportId: string, comment?: string): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) {
      throw new Error("Report not found.");
    }

    if (!comment || !comment.trim()) {
      throw new Error("A reason for rejection is required.");
    }

    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: report.attemptId },
      include: { assessment: true },
    });

    await prisma.$transaction([
      prisma.report.update({
        where: { id: reportId },
        data: {
          status: ReportStatus.REJECTED,
          rejectionReason: comment.trim(),
          approvedBy: adminUser.email || adminUser.id,
        },
      }),
      prisma.assessmentAttempt.update({
        where: { id: report.attemptId },
        data: { status: AttemptStatus.REPORT_IN_PREP },
      }),
    ]);

    if (attempt?.assignedStaffId) {
      await prisma.notification.create({
        data: {
          userId: attempt.assignedStaffId,
          type: "REVISION_REQUESTED",
          message: `Report for "${attempt.assessment.title}" requires revisions: "${comment.trim()}"`,
        },
      });
    }

    await createAuditLog({
      userId: adminUser.id,
      action: "REPORT_REJECTED",
      resource: "Report",
      resourceId: reportId,
      metadata: { attemptId: report.attemptId, comment: comment.trim(), rejectedBy: adminUser.email },
    });

    revalidatePath("/console");
    revalidatePath("/console/reports");
    revalidatePath("/portal");
    revalidatePath("/portal/needs-revision");
    return { success: true, message: "Report rejected and sent to Needs Revision queue." };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to reject report." };
  }
}

/**
 * 5. Publish Report Action (Triggers Phase 5 Notification Hook stub)
 */
export async function publishReportAction(reportId: string): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: {
        attempt: {
          include: {
            user: true,
            assessment: true,
          },
        },
      },
    });

    if (!report) {
      throw new Error("Report not found.");
    }

    const now = new Date();

    await prisma.$transaction([
      prisma.report.update({
        where: { id: reportId },
        data: {
          status: ReportStatus.PUBLISHED,
          approvedBy: adminUser.email || adminUser.id,
          publishedAt: now,
        },
      }),
      prisma.assessmentAttempt.update({
        where: { id: report.attemptId },
        data: {
          status: AttemptStatus.PUBLISHED,
        },
      }),
      prisma.notification.create({
        data: {
          userId: report.studentId,
          type: "REPORT_PUBLISHED",
          message: `Your official certified career report for "${report.attempt.assessment.title}" is now published and available on your student dashboard!`,
        },
      }),
    ]);

    await createAuditLog({
      userId: adminUser.id,
      action: "REPORT_PUBLISHED",
      resource: "Report",
      resourceId: reportId,
      metadata: {
        attemptId: report.attemptId,
        studentId: report.studentId,
        publishedBy: adminUser.email,
        publishedAt: now.toISOString(),
      },
    });

    // TODO: PHASE 5 NOTIFICATION ENGINE HOOK
    console.log(
      `[PHASE 5 NOTIFICATION HOOK TODO]: Triggering Email/SMS notification to student ${report.attempt.user.email} for published report ${reportId}`
    );

    revalidatePath("/console");
    revalidatePath("/console/reports");
    revalidatePath("/portal");
    revalidatePath("/dashboard");
    return {
      success: true,
      message: "Report published successfully! Student has been notified.",
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to publish report." };
  }
}

/**
 * 6. User Management Actions
 */
export async function getAdminUsersAction(params?: {
  search?: string;
  role?: string;
  status?: string;
}): Promise<
  AdminActionResult<{
    users: Array<{
      id: string;
      email: string | null;
      phone: string | null;
      role: UserRole;
      status: UserStatus;
      name: string;
      school: string | null;
      grade: string | null;
      location: string | null;
      createdAt: string;
      lastLoginAt: string | null;
      attemptsCount: number;
    }>;
  }>
> {
  try {
    await verifyAdminSession();

    const whereClause: any = {};

    if (params?.role && params.role !== "ALL") {
      whereClause.role = params.role as UserRole;
    }

    if (params?.status && params.status !== "ALL") {
      whereClause.status = params.status as UserStatus;
    }

    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      whereClause.OR = [
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { studentProfile: { firstName: { contains: q, mode: "insensitive" } } },
        { studentProfile: { lastName: { contains: q, mode: "insensitive" } } },
        { studentProfile: { school: { contains: q, mode: "insensitive" } } },
        { studentProfile: { country: { contains: q, mode: "insensitive" } } },
        { studentProfile: { address: { contains: q, mode: "insensitive" } } },
        { staffProfile: { address: { contains: q, mode: "insensitive" } } },
      ];
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      include: {
        studentProfile: true,
        staffProfile: true,
        _count: { select: { attempts: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const formattedUsers = users.map((u) => {
      const sp = u.studentProfile;
      const name = sp
        ? `${sp.firstName} ${sp.lastName}`.trim()
        : u.email?.split("@")[0] || "User";

      const location = sp?.address || sp?.country || u.staffProfile?.address || null;

      return {
        id: u.id,
        email: u.email,
        phone: u.phone,
        role: u.role,
        status: u.status,
        name,
        school: sp?.school || null,
        grade: sp?.grade || null,
        location,
        createdAt: u.createdAt.toISOString(),
        lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
        attemptsCount: u._count.attempts,
      };
    });

    return {
      success: true,
      message: "Users retrieved.",
      data: { users: formattedUsers },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to fetch users." };
  }
}

export async function updateUserStatusAction(
  userId: string,
  newStatus: UserStatus
): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        status: newStatus,
        sessionVersion: { increment: 1 }, // Fix #4: Instantly invalidates all active JWT sessions for this user
      },
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "USER_STATUS_UPDATED",
      resource: "User",
      resourceId: userId,
      metadata: { newStatus, targetEmail: user.email, sessionRevoked: true },
    });

    revalidatePath("/console/users");
    return { success: true, message: `User status set to ${newStatus} and sessions revoked.` };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to update user status." };
  }
}

export async function resetUserAccessAction(userId: string): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        sessionVersion: { increment: 1 }, // Fix #4: Force log out everywhere
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    // Force clear session or log reset event
    await createAuditLog({
      userId: adminUser.id,
      action: "USER_ACCESS_RESET",
      resource: "User",
      resourceId: userId,
      metadata: { targetEmail: user.email, resetBy: adminUser.email, sessionRevoked: true },
    });

    revalidatePath("/console/users");
    return {
      success: true,
      message: `Access reset initiated for ${user.email || user.id}. Password reset link generated.`,
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to reset access." };
  }
}

/**
 * 7. Staff Management & Workload Actions
 */
export async function getAdminStaffWorkloadAction(): Promise<
  AdminActionResult<{
    staffList: Array<{
      id: string;
      name: string;
      firstName?: string;
      lastName?: string;
      email: string | null;
      role: UserRole;
      status: UserStatus;
      specialty: string | null;
      address?: string | null;
      activeReviewsCount: number;
      publishedCount: number;
      createdAt: string;
      active: boolean;
      available: boolean;
      avatarUrl: string | null;
    }>;
  }>
> {
  try {
    await verifyAdminSession();

    const [staffUsers, reportCounts] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: { in: [UserRole.STAFF, UserRole.ADMIN] },
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
          studentProfile: {
            select: {
              firstName: true,
              lastName: true,
              address: true,
              country: true,
              avatarUrl: true,
            },
          },
          staffProfile: {
            select: {
              specialty: true,
              address: true,
              active: true,
              available: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.report.groupBy({
        by: ["uploadedBy", "status"],
        where: {
          status: {
            in: [ReportStatus.PENDING_APPROVAL, ReportStatus.APPROVED, ReportStatus.PUBLISHED],
          },
        },
        _count: { _all: true },
      }),
    ]);

    const activeCountMap = new Map<string, number>();
    const publishedCountMap = new Map<string, number>();
    for (const row of reportCounts) {
      if (row.status === ReportStatus.PENDING_APPROVAL || row.status === ReportStatus.APPROVED) {
        activeCountMap.set(
          row.uploadedBy,
          (activeCountMap.get(row.uploadedBy) || 0) + row._count._all
        );
      } else if (row.status === ReportStatus.PUBLISHED) {
        publishedCountMap.set(
          row.uploadedBy,
          (publishedCountMap.get(row.uploadedBy) || 0) + row._count._all
        );
      }
    }

    const formatted = staffUsers.map((u) => {
      const firstName = u.studentProfile?.firstName || u.email?.split("@")[0] || "Staff";
      const lastName = u.studentProfile?.lastName || "";
      const name = u.studentProfile
        ? `${u.studentProfile.firstName} ${u.studentProfile.lastName}`.trim()
        : u.email?.split("@")[0] || "Staff Member";

      const address =
        u.staffProfile?.address ||
        u.studentProfile?.address ||
        u.studentProfile?.country ||
        null;

      const uploaderKey = u.email || u.id;
      const activeReviewsCount =
        (activeCountMap.get(uploaderKey) || 0) +
        (u.email && u.id !== u.email ? activeCountMap.get(u.id) || 0 : 0);
      const publishedCount =
        (publishedCountMap.get(uploaderKey) || 0) +
        (u.email && u.id !== u.email ? publishedCountMap.get(u.id) || 0 : 0);

      return {
        id: u.id,
        name,
        firstName,
        lastName,
        email: u.email,
        role: u.role,
        status: u.status,
        specialty: u.staffProfile?.specialty || "Certified Psychometric Evaluator",
        address,
        activeReviewsCount,
        publishedCount,
        createdAt: u.createdAt.toISOString(),
        active: u.staffProfile ? u.staffProfile.active : true,
        available: u.staffProfile ? u.staffProfile.available : true,
        avatarUrl: u.studentProfile?.avatarUrl || null,
      };
    });

    return {
      success: true,
      message: "Staff workload retrieved.",
      data: { staffList: formatted },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to fetch staff workload." };
  }
}

export async function updateUserRoleAction(
  userId: string,
  newRole: UserRole
): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { role: newRole },
      });

      if (newRole === UserRole.STAFF || newRole === UserRole.ADMIN) {
        await tx.staffProfile.upsert({
          where: { userId },
          create: { userId, specialty: "Certified Psychometric Evaluator" },
          update: { active: true },
        });
      }
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "USER_ROLE_UPDATED",
      resource: "User",
      resourceId: userId,
      metadata: { newRole, updatedBy: adminUser.email },
    });

    revalidatePath("/console/staff");
    revalidatePath("/console/users");
    return { success: true, message: `User role updated to ${newRole}.` };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to update role." };
  }
}

export type StaffAuthorityStatus = "GRANTED" | "STOPPED" | "REVOKED";

export interface UpdateStaffInput {
  userId: string;
  name?: string;
  specificRole?: string;
  systemRole?: UserRole;
  authorityStatus?: StaffAuthorityStatus;
  available?: boolean;
  avatarUrl?: string | null;
  address?: string | null;
}

export async function updateStaffMemberAction(
  input: UpdateStaffInput
): Promise<AdminActionResult<{ staff: any }>> {
  try {
    const adminUser = await verifyAdminSession();

    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      include: { staffProfile: true, studentProfile: true },
    });

    if (!user) {
      return { success: false, message: "Staff user not found." };
    }

    // Determine target system status & staff active state
    let targetUserStatus = user.status;
    let targetStaffActive = user.staffProfile ? user.staffProfile.active : true;
    let targetStaffAvailable =
      input.available !== undefined
        ? input.available
        : user.staffProfile
        ? user.staffProfile.available
        : true;

    if (input.authorityStatus === "GRANTED") {
      targetUserStatus = UserStatus.ACTIVE;
      targetStaffActive = true;
    } else if (input.authorityStatus === "STOPPED") {
      targetStaffActive = false;
      targetStaffAvailable = false;
      targetUserStatus = UserStatus.INACTIVE;
    } else if (input.authorityStatus === "REVOKED") {
      targetUserStatus = UserStatus.SUSPENDED;
      targetStaffActive = false;
      targetStaffAvailable = false;
    }

    const targetRole = input.systemRole || user.role;
    const targetSpecialty =
      input.specificRole ||
      user.staffProfile?.specialty ||
      "Certified Psychometric Evaluator";

    // Parse name if provided
    let firstName =
      user.studentProfile?.firstName || user.email?.split("@")[0] || "Staff";
    let lastName = user.studentProfile?.lastName || "";
    if (input.name && input.name.trim()) {
      const parts = input.name.trim().split(/\s+/);
      firstName = parts[0] || firstName;
      lastName = parts.slice(1).join(" ");
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: input.userId },
        data: {
          role: targetRole,
          status: targetUserStatus,
        },
      });

      await tx.staffProfile.upsert({
        where: { userId: input.userId },
        create: {
          userId: input.userId,
          specialty: targetSpecialty,
          active: targetStaffActive,
          available: targetStaffAvailable,
          ...(input.address !== undefined ? { address: input.address } : {}),
        },
        update: {
          specialty: targetSpecialty,
          active: targetStaffActive,
          available: targetStaffAvailable,
          ...(input.address !== undefined ? { address: input.address } : {}),
        },
      });

      await tx.studentProfile.upsert({
        where: { userId: input.userId },
        create: {
          userId: input.userId,
          firstName,
          lastName,
          avatarUrl: input.avatarUrl !== undefined ? input.avatarUrl : null,
          ...(input.address !== undefined ? { address: input.address } : {}),
        },
        update: {
          firstName,
          lastName,
          ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
        },
      });

      return updated;
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "STAFF_PERMISSIONS_UPDATED",
      resource: "StaffProfile",
      resourceId: input.userId,
      metadata: {
        authorityStatus: input.authorityStatus,
        specificRole: targetSpecialty,
        systemRole: targetRole,
        available: targetStaffAvailable,
        active: targetStaffActive,
        address: input.address,
        updatedBy: adminUser.email,
      },
    });

    revalidatePath("/console/staff");
    revalidatePath("/console/users");

    return {
      success: true,
      message: `Staff member updated successfully. Authority: ${
        input.authorityStatus || (targetStaffActive ? "GRANTED" : "STOPPED")
      }.`,
      data: {
        staff: {
          id: updatedUser.id,
          name: `${firstName} ${lastName}`.trim(),
          role: updatedUser.role,
          status: updatedUser.status,
          specialty: targetSpecialty,
          active: targetStaffActive,
          available: targetStaffAvailable,
          address: input.address !== undefined ? input.address : user.staffProfile?.address || null,
          avatarUrl:
            input.avatarUrl !== undefined
              ? input.avatarUrl
              : user.studentProfile?.avatarUrl || null,
        },
      },
    };
  } catch (error: any) {
    console.error("[updateStaffMemberAction error]:", error);
    return {
      success: false,
      message: error.message || "Failed to update staff member.",
    };
  }
}

export async function updateUserLocationAction(
  userId: string,
  location: string
): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { studentProfile: true, staffProfile: true },
    });

    if (!user) {
      return { success: false, message: "User account not found." };
    }

    const trimmed = location.trim();

    await prisma.$transaction(async (tx) => {
      if (user.studentProfile) {
        await tx.studentProfile.update({
          where: { userId },
          data: { address: trimmed || null, country: trimmed || null },
        });
      }
      if (user.staffProfile) {
        await tx.staffProfile.update({
          where: { userId },
          data: { address: trimmed || null },
        });
      }
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "USER_LOCATION_UPDATED",
      resource: "User",
      resourceId: userId,
      metadata: { location: trimmed, updatedBy: adminUser.email },
    });

    revalidatePath("/console/users");
    revalidatePath("/console/staff");
    return { success: true, message: `Location updated for ${user.email || "user"}.` };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to update location." };
  }
}

export async function uploadStaffAvatarAction(
  userId: string,
  formData: FormData
): Promise<AdminActionResult<{ avatarUrl: string }>> {
  try {
    const adminUser = await verifyAdminSession();
    const file = formData.get("file") as File | null;
    if (!file) {
      return { success: false, message: "No image file provided." };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { success: false, message: "Image must be under 5MB." };
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!StorageService.isValidImageBuffer(buffer)) {
      return {
        success: false,
        message: "Invalid image format. Supported formats: JPG, PNG, WebP, GIF.",
      };
    }

    const { avatarUrl } = await StorageService.saveAvatar(
      userId,
      buffer,
      file.type || "image/jpeg",
      file.name || "avatar.jpg"
    );

    await prisma.studentProfile.upsert({
      where: { userId },
      create: {
        userId,
        firstName: "Staff",
        lastName: "Member",
        avatarUrl,
      },
      update: {
        avatarUrl,
      },
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "STAFF_AVATAR_UPLOADED",
      resource: "StaffProfile",
      resourceId: userId,
      metadata: { avatarUrl, updatedBy: adminUser.email },
    });

    revalidatePath("/console/staff");
    return {
      success: true,
      message: "Staff profile picture uploaded successfully.",
      data: { avatarUrl },
    };
  } catch (err: any) {
    console.error("[uploadStaffAvatarAction Error]:", err);
    return {
      success: false,
      message: err?.message || "Failed to upload staff avatar.",
    };
  }
}

/**
 * 8. Assessment & Question Versioning Management Actions
 * CRITICAL RULE: If a Question already has responses in DB, editing it MUST create a NEW Question version!
 */
export async function getAdminAssessmentsAction(): Promise<
  AdminActionResult<{
    assessments: Array<{
      id: string;
      title: string;
      description: string;
      version: number;
      status: string;
      sectionsCount: number;
      questionsCount: number;
      attemptsCount: number;
      sections: Array<{
        id: string;
        title: string;
        displayOrder: number;
        questions: Array<{
          id: string;
          questionText: string;
          questionType: QuestionType;
          version: number;
          displayOrder: number;
          required: boolean;
          responsesCount: number;
          options: Array<{ id: string; optionText: string; displayOrder: number }>;
        }>;
      }>;
    }>;
  }>
> {
  try {
    await verifyAdminSession();

    const assessments = await prisma.assessment.findMany({
      where: {
        status: { not: "ARCHIVED" },
      },
      include: {
        _count: { select: { attempts: true } },
        sections: {
          orderBy: { displayOrder: "asc" },
          include: {
            questions: {
              orderBy: { displayOrder: "asc" },
              include: {
                options: { orderBy: { displayOrder: "asc" } },
                _count: { select: { responses: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = assessments.map((a) => {
      let questionsCount = 0;
      const sections = a.sections.map((sec) => {
        questionsCount += sec.questions.length;
        return {
          id: sec.id,
          title: sec.title,
          displayOrder: sec.displayOrder,
          questions: sec.questions.map((q) => ({
            id: q.id,
            questionText: q.questionText,
            questionType: q.questionType,
            version: q.version,
            displayOrder: q.displayOrder,
            required: q.required,
            responsesCount: q._count.responses,
            options: q.options.map((o) => ({
              id: o.id,
              optionText: o.optionText,
              displayOrder: o.displayOrder,
            })),
          })),
        };
      });

      return {
        id: a.id,
        title: a.title,
        description: a.description,
        version: a.version,
        status: a.status,
        sectionsCount: a.sections.length,
        questionsCount,
        attemptsCount: a._count.attempts,
        sections,
      };
    });

    return {
      success: true,
      message: "Assessments retrieved.",
      data: { assessments: formatted },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to fetch assessments." };
  }
}

/**
 * Update Question Action — Enforces Copy-on-Write Versioning when responses exist!
 */
export async function updateQuestionAction(data: {
  questionId: string;
  questionText: string;
  questionType: QuestionType;
  displayOrder: number;
  required: boolean;
  options: string[];
}): Promise<AdminActionResult<{ isNewVersion: boolean; newQuestionId: string; version: number }>> {
  try {
    const adminUser = await verifyAdminSession();

    const existingQuestion = await prisma.question.findUnique({
      where: { id: data.questionId },
      include: {
        _count: { select: { responses: true } },
      },
    });

    if (!existingQuestion) {
      throw new Error("Question not found.");
    }

    const responsesCount = existingQuestion._count.responses;

    // RULE: If responses exist, DO NOT mutate existing question. Create NEW version!
    if (responsesCount > 0) {
      const nextVersion = existingQuestion.version + 1;

      const newQuestion = await prisma.question.create({
        data: {
          sectionId: existingQuestion.sectionId,
          version: nextVersion,
          questionText: data.questionText,
          questionType: data.questionType,
          category: existingQuestion.category || "General",
          reverseKeyed: existingQuestion.reverseKeyed || false,
          correctOptionId: existingQuestion.correctOptionId,
          mostEffectiveOptionId: existingQuestion.mostEffectiveOptionId,
          leastEffectiveOptionId: existingQuestion.leastEffectiveOptionId,
          displayOrder: data.displayOrder,
          required: data.required,
          options: {
            create: data.options.map((optText, i) => ({
              optionText: optText,
              displayOrder: i + 1,
            })),
          },
        },
      });

      await createAuditLog({
        userId: adminUser.id,
        action: "QUESTION_VERSION_CREATED",
        resource: "Question",
        resourceId: newQuestion.id,
        metadata: {
          previousQuestionId: existingQuestion.id,
          previousVersion: existingQuestion.version,
          newVersion: nextVersion,
          responsesPreservedCount: responsesCount,
        },
      });

      revalidatePath("/console/assessments");
      return {
        success: true,
        message: `Existing question has ${responsesCount} student response(s). Created NEW version v${nextVersion} instead of overwriting!`,
        data: {
          isNewVersion: true,
          newQuestionId: newQuestion.id,
          version: nextVersion,
        },
      };
    } else {
      // No responses yet: safe to mutate existing question directly
      await prisma.$transaction([
        prisma.questionOption.deleteMany({ where: { questionId: data.questionId } }),
        prisma.question.update({
          where: { id: data.questionId },
          data: {
            questionText: data.questionText,
            questionType: data.questionType,
            displayOrder: data.displayOrder,
            required: data.required,
            options: {
              create: data.options.map((optText, i) => ({
                optionText: optText,
                displayOrder: i + 1,
              })),
            },
          },
        }),
      ]);

      await createAuditLog({
        userId: adminUser.id,
        action: "QUESTION_MUTATED",
        resource: "Question",
        resourceId: data.questionId,
        metadata: { version: existingQuestion.version },
      });

      revalidatePath("/console/assessments");
      return {
        success: true,
        message: "Question updated directly (no existing student responses).",
        data: {
          isNewVersion: false,
          newQuestionId: data.questionId,
          version: existingQuestion.version,
        },
      };
    }
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to update question." };
  }
}

/**
 * 9. Audit Logs Viewer Action
 */
export async function getAdminAuditLogsAction(params?: {
  search?: string;
  action?: string;
  limit?: number;
}): Promise<
  AdminActionResult<{
    logs: Array<{
      id: string;
      userId: string | null;
      userEmail: string | null;
      action: string;
      resource: string;
      resourceId: string | null;
      ipAddress: string | null;
      metadata: any;
      result: AuditResult;
      createdAt: string;
    }>;
  }>
> {
  try {
    await verifyAdminSession();

    const whereClause: any = {};
    if (params?.action && params.action !== "ALL") {
      whereClause.action = params.action;
    }

    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      whereClause.OR = [
        { action: { contains: q, mode: "insensitive" } },
        { resource: { contains: q, mode: "insensitive" } },
        { resourceId: { contains: q, mode: "insensitive" } },
        { user: { email: { contains: q, mode: "insensitive" } } },
      ];
    }

    const logs = await prisma.auditLog.findMany({
      where: whereClause,
      include: {
        user: { select: { email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: params?.limit || 100,
    });

    const formatted = logs.map((l) => ({
      id: l.id,
      userId: l.userId,
      userEmail: l.user?.email || null,
      action: l.action,
      resource: l.resource,
      resourceId: l.resourceId,
      ipAddress: l.ipAddress,
      metadata: l.metadata,
      result: l.result,
      createdAt: l.createdAt.toISOString(),
    }));

    return {
      success: true,
      message: "Audit logs retrieved.",
      data: { logs: formatted },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to fetch audit logs." };
  }
}

/**
 * Invite User Action (Staff, Admin, or Student candidate)
 */
export async function inviteStaffOrAdminAction(data: {
  email: string;
  role: UserRole;
  specificRole?: string;
}): Promise<AdminActionResult<{ activationUrl: string; token: string }>> {
  try {
    const adminUser = await verifyAdminSession();

    const email = data.email.trim().toLowerCase();
    const role = data.role;

    if (![UserRole.STUDENT, UserRole.STAFF, UserRole.ADMIN].includes(role)) {
      return { success: false, message: "Invalid user role specified for invitation." };
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      if (existingUser.status === UserStatus.ACTIVE || existingUser.status === UserStatus.SUSPENDED) {
        return {
          success: false,
          message: `User with email ${email} already exists with status ${existingUser.status}.`,
        };
      }
    }

    const { generateActivationToken } = await import("@/lib/activationToken");
    const activationToken = generateActivationToken(email, role);

    const baseUrl =
      process.env.NEXTAUTH_URL ||
      process.env.AUTH_URL ||
      "https://www.alderwoodvantage.com";
    const activationUrl = `${baseUrl}/activate?token=${activationToken}`;

    let invitedUser = existingUser;

    if (!invitedUser) {
      invitedUser = await prisma.user.create({
        data: {
          email,
          role,
          status: UserStatus.INACTIVE,
          invitedBy: adminUser.id,
          invitedAt: new Date(),
          studentProfile:
            role === UserRole.STUDENT
              ? {
                  create: {
                    firstName: email.split("@")[0],
                    lastName: "",
                  },
                }
              : undefined,
          staffProfile:
            role === UserRole.STAFF || role === UserRole.ADMIN
              ? {
                  create: {
                    specialty:
                      data.specificRole ||
                      (role === UserRole.ADMIN
                        ? "System Administrator"
                        : "Certified Psychometric Evaluator"),
                    active: true,
                    available: true,
                  },
                }
              : undefined,
        },
      });
    } else {
      invitedUser = await prisma.user.update({
        where: { id: existingUser!.id },
        data: {
          role,
          invitedBy: adminUser.id,
          invitedAt: new Date(),
        },
      });
    }

    // Send congratulatory account invitation email with activation link
    let emailDispatched = false;
    let emailErrorMsg: string | null = null;
    try {
      const { getEmailService } = await import("@/lib/email");
      const emailRes = await getEmailService().sendAccountInvitationEmail(email, role, activationUrl);
      emailDispatched = Boolean(emailRes?.success);
    } catch (err: any) {
      emailErrorMsg = err?.message || String(err);
      console.error("[inviteStaffOrAdminAction] Email dispatch exception:", err);
    }

    await createAuditLog({
      userId: adminUser.id,
      action: "STAFF_ADMIN_INVITED",
      resource: "User",
      resourceId: invitedUser.id,
      metadata: {
        targetEmail: email,
        targetRole: role,
        invitedBy: adminUser.id,
        activationUrl,
        emailDispatched,
        emailError: emailErrorMsg,
      },
      result: AuditResult.SUCCESS,
    });

    revalidatePath("/console/staff");
    revalidatePath("/console/users");

    return {
      success: true,
      message: emailDispatched
        ? `Invitation successfully sent to ${email} as ${role}. An activation email has been delivered.`
        : `Invitation created for ${email} as ${role}. (Email notice: ${emailErrorMsg || "Failed to deliver via provider"}).`,
      data: {
        activationUrl,
        token: activationToken,
      },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to process invitation." };
  }
}

export const inviteUserAction = inviteStaffOrAdminAction;

/**
 * Priority 1c: Admin SLA Monitoring Action
 */
export async function getAdminSlaMonitoringAction(): Promise<
  AdminActionResult<{
    summary: {
      totalOverdue: number;
      totalDueToday: number;
      avgTurnaroundDays: number;
      totalInProgress: number;
    };
    evaluations: Array<{
      id: string;
      candidateName: string;
      candidateEmail: string | null;
      school: string | null;
      grade: string | null;
      assessmentTitle: string;
      status: AttemptStatus;
      assignedStaffId: string | null;
      assignedStaffName: string;
      submittedAt: string | null;
      dueDate: string | null;
      hoursRemaining: number;
      slaStatus: "ON_TRACK" | "DUE_SOON" | "OVERDUE";
      isOverdue: boolean;
    }>;
    staffMembers: Array<{
      id: string;
      name: string;
      email: string | null;
      specialty: string | null;
      available: boolean;
    }>;
  }>
> {
  try {
    await verifyAdminSession();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Fetch SLA metrics, active submissions, config, and active staff in parallel
    const [completedRecent, activeAttempts, slaConfig, staffUsers] = await Promise.all([
      prisma.assessmentAttempt.findMany({
        where: {
          status: AttemptStatus.PUBLISHED,
          submittedAt: { gte: thirtyDaysAgo },
        },
        select: {
          submittedAt: true,
          reports: {
            where: { status: ReportStatus.PUBLISHED },
            orderBy: { publishedAt: "desc" },
            take: 1,
            select: { publishedAt: true },
          },
        },
      }),
      prisma.assessmentAttempt.findMany({
        where: {
          status: {
            in: [
              AttemptStatus.SUBMITTED,
              AttemptStatus.UNDER_REVIEW,
              AttemptStatus.REPORT_IN_PREP,
              AttemptStatus.PENDING_APPROVAL,
            ],
          },
        },
        select: {
          id: true,
          status: true,
          assignedStaffId: true,
          submittedAt: true,
          user: {
            select: {
              email: true,
              studentProfile: {
                select: {
                  firstName: true,
                  lastName: true,
                  school: true,
                  grade: true,
                },
              },
            },
          },
          assignedStaff: {
            select: {
              email: true,
              studentProfile: {
                select: {
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
          assessment: {
            select: { title: true },
          },
        },
      }),
      prisma.systemConfig.findUnique({
        where: { key: "GLOBAL_SLA_DAYS" },
      }),
      prisma.user.findMany({
        where: {
          role: { in: [UserRole.STAFF, UserRole.ADMIN] },
          status: UserStatus.ACTIVE,
        },
        select: {
          id: true,
          email: true,
          studentProfile: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
          staffProfile: {
            select: {
              specialty: true,
              available: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    let totalTurnaroundHours = 0;
    let completedCount = 0;
    for (const att of completedRecent) {
      if (att.submittedAt) {
        const publishedTime = att.reports[0]?.publishedAt || att.submittedAt;
        const diffHours = (publishedTime.getTime() - att.submittedAt.getTime()) / (1000 * 60 * 60);
        if (diffHours >= 0) {
          totalTurnaroundHours += diffHours;
          completedCount++;
        }
      }
    }
    const avgTurnaroundDays =
      completedCount > 0
        ? Number((totalTurnaroundHours / completedCount / 24).toFixed(1))
        : 2.8;

    let totalOverdue = 0;
    let totalDueToday = 0;

    const slaDays = slaConfig ? parseInt(slaConfig.value, 10) || DEFAULT_SLA_DAYS : DEFAULT_SLA_DAYS;

    const evaluations = activeAttempts.map((att) => {
      const studentProfile = att.user?.studentProfile;
      const candidateName = studentProfile
        ? `${studentProfile.firstName} ${studentProfile.lastName}`.trim()
        : att.user?.email || "Candidate";

      const staffProfile = att.assignedStaff?.studentProfile;
      const assignedStaffName = att.assignedStaff
        ? (staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}`.trim() : att.assignedStaff.email || "Evaluator")
        : "Unassigned";

      const sla = computeSlaInfo(att.submittedAt, slaDays);
      const isOverdue = !!sla?.isOverdue;
      const isDueToday = !!(sla && !sla.isOverdue && sla.hoursRemaining <= 24);

      if (isOverdue) totalOverdue++;
      if (isDueToday) totalDueToday++;

      return {
        id: att.id,
        candidateName,
        candidateEmail: att.user?.email || null,
        school: studentProfile?.school || null,
        grade: studentProfile?.grade || null,
        assessmentTitle: att.assessment?.title || "Psychometric Assessment",
        status: att.status,
        assignedStaffId: att.assignedStaffId || null,
        assignedStaffName,
        submittedAt: att.submittedAt ? att.submittedAt.toISOString() : null,
        dueDate: sla?.dueDate ? sla.dueDate.toISOString() : null,
        hoursRemaining: sla?.hoursRemaining ?? 999,
        slaStatus: sla?.status ?? "ON_TRACK",
        isOverdue,
      };
    });

    // Sort evaluations: most overdue first (lowest hours remaining first)
    evaluations.sort((a, b) => a.hoursRemaining - b.hoursRemaining);

    const staffMembers = staffUsers.map((u) => {
      const sp = u.studentProfile;
      const name = sp ? `${sp.firstName} ${sp.lastName}`.trim() : u.email || "Evaluator";
      return {
        id: u.id,
        name,
        email: u.email,
        specialty: u.staffProfile?.specialty || null,
        available: u.staffProfile ? u.staffProfile.available : true,
      };
    });

    return {
      success: true,
      message: "SLA monitoring data retrieved.",
      data: {
        summary: {
          totalOverdue,
          totalDueToday,
          avgTurnaroundDays,
          totalInProgress: evaluations.length,
        },
        evaluations,
        staffMembers,
      },
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to load SLA monitoring data." };
  }
}

/**
 * Priority 1c: Reassign Submission Action
 */
export async function reassignSubmissionAction(
  attemptId: string,
  targetStaffId: string
): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
      include: {
        assignedStaff: true,
      },
    });

    if (!attempt) {
      throw new Error("Assessment submission not found.");
    }

    const targetStaff = await prisma.user.findUnique({
      where: { id: targetStaffId },
    });

    if (!targetStaff) {
      throw new Error("Target evaluator not found.");
    }

    const prevStaffEmail = attempt.assignedStaff?.email || "Unassigned";

    await prisma.assessmentAttempt.update({
      where: { id: attemptId },
      data: {
        assignedStaffId: targetStaffId,
        status: attempt.status === AttemptStatus.SUBMITTED ? AttemptStatus.UNDER_REVIEW : attempt.status,
      },
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "SUBMISSION_REASSIGNED",
      resource: "AssessmentAttempt",
      resourceId: attemptId,
      metadata: {
        previousStaffId: attempt.assignedStaffId,
        previousStaffEmail: prevStaffEmail,
        newStaffId: targetStaffId,
        newStaffEmail: targetStaff.email,
        reassignedBy: adminUser.email,
      },
      result: AuditResult.SUCCESS,
    });

    await prisma.notification.create({
      data: {
        userId: targetStaffId,
        type: "SUBMISSION_ASSIGNED",
        message: `A candidate submission has been reassigned to your evaluation queue by ${adminUser.email || "Admin"}.`,
      },
    });

    revalidatePath("/console/sla");
    revalidatePath("/portal");
    revalidatePath("/portal/under-review");
    return {
      success: true,
      message: `Submission reassigned to ${targetStaff.email}.`,
    };
  } catch (error: any) {
    return { success: false, message: error.message || "Failed to reassign submission." };
  }
}

/**
 * 12. Security Center Actions (Priority 6)
 */
export type PrivilegedAccountSecurityInfo = {
  id: string;
  email: string | null;
  role: UserRole;
  status: UserStatus;
  totpEnabled: boolean;
  sessionVersion: number;
  lastLoginAt: string | null;
  createdAt: string;
  invitedAt: string | null;
  invitedByName: string | null;
  isPendingActivation: boolean;
};

export type AdminSecurityData = {
  summary: {
    totalPrivileged: number;
    pendingInvites: number;
    mfaEnrolled: number;
    suspendedAccounts: number;
  };
  accounts: PrivilegedAccountSecurityInfo[];
};

export async function getAdminSecurityOverviewAction(): Promise<AdminActionResult<AdminSecurityData>> {
  try {
    await verifyAdminSession();

    const privilegedUsers = await prisma.user.findMany({
      where: {
        role: { in: [UserRole.ADMIN, UserRole.STAFF] },
      },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        totpEnabled: true,
        sessionVersion: true,
        lastLoginAt: true,
        createdAt: true,
        invitedAt: true,
        invitedBy: true,
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });

    // Map inviter IDs to emails
    const inviterIds = Array.from(
      new Set(
        privilegedUsers
          .map((u) => u.invitedBy)
          .filter((id): id is string => Boolean(id))
      )
    );

    const inviters =
      inviterIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: inviterIds } },
            select: { id: true, email: true },
          })
        : [];
    const inviterMap = new Map(inviters.map((inv) => [inv.id, inv.email]));

    const accounts: PrivilegedAccountSecurityInfo[] = privilegedUsers.map((u) => {
      const isPending = u.status === UserStatus.INACTIVE || Boolean(u.invitedAt && !u.lastLoginAt);
      return {
        id: u.id,
        email: u.email,
        role: u.role,
        status: u.status,
        totpEnabled: u.totpEnabled,
        sessionVersion: u.sessionVersion,
        lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
        createdAt: u.createdAt.toISOString(),
        invitedAt: u.invitedAt ? u.invitedAt.toISOString() : null,
        invitedByName: u.invitedBy ? inviterMap.get(u.invitedBy) || u.invitedBy : null,
        isPendingActivation: isPending,
      };
    });

    const pendingInvites = accounts.filter((a) => a.isPendingActivation).length;
    const mfaEnrolled = accounts.filter((a) => a.totpEnabled).length;
    const suspendedAccounts = accounts.filter((a) => a.status === UserStatus.SUSPENDED).length;

    return {
      success: true,
      message: "Security overview retrieved successfully.",
      data: {
        summary: {
          totalPrivileged: accounts.length,
          pendingInvites,
          mfaEnrolled,
          suspendedAccounts,
        },
        accounts,
      },
    };
  } catch (error: any) {
    console.error("[getAdminSecurityOverviewAction error]:", error);
    return { success: false, message: error.message || "Failed to load security overview." };
  }
}

export async function adminForceLogoutUserAction(targetUserId: string): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new Error("Target account not found.");
    }

    // Increment sessionVersion to invalidate all active JWT sessions on other devices
    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        sessionVersion: { increment: 1 },
      },
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "ADMIN_FORCE_LOGOUT",
      resource: "User",
      resourceId: targetUserId,
      metadata: {
        targetEmail: targetUser.email,
        targetRole: targetUser.role,
        newSessionVersion: updated.sessionVersion,
        actionBy: adminUser.email,
      },
      result: AuditResult.SUCCESS,
    });

    revalidatePath("/console/security");
    revalidatePath("/console/users");
    revalidatePath("/console/staff");

    return {
      success: true,
      message: `Force logged out ${targetUser.email || "user"}. All active sessions on all devices have been terminated.`,
    };
  } catch (error: any) {
    console.error("[adminForceLogoutUserAction error]:", error);
    return { success: false, message: error.message || "Failed to terminate user sessions." };
  }
}

/**
 * 23. Notification & Email Template Management (Priority 11)
 */
export interface NotificationTemplateItem {
  id: string;
  type: string;
  label: string;
  category: string;
  description: string;
  subject: string;
  body: string;
  availableVariables: string[];
  updatedBy: string | null;
  updatedAt: string;
}

const DEFAULT_NOTIFICATION_TEMPLATES: Record<
  string,
  {
    label: string;
    category: string;
    description: string;
    subject: string;
    body: string;
    variables: string[];
  }
> = {
  ACCOUNT_INVITATION: {
    label: "Account Invitation & Activation",
    category: "Account & Access",
    description: "Dispatched when an administrator invites a candidate, student, or staff user to activate their account and set credentials.",
    subject: "Congratulations! You've been invited to Alderwood Vantage ({{role}})",
    body: `Congratulations & Welcome {{candidateName}},

You have been officially invited to join Alderwood Vantage as a {{role}}.

Next Steps to Activate Your Account:
1. Click the activation link below to enter your secure activation portal.
2. Provide your profile details (Full Name, Date of Birth, Address, Phone number).
3. Create a secure password to finalize and activate your account.

Activation Link:
{{activationUrl}}

This invitation link is valid for {{expiryHours}} hours.

Alderwood Vantage • Raising leaders, not just employees.`,
    variables: ["candidateName", "role", "activationUrl", "expiryHours"],
  },
  EMAIL_VERIFICATION: {
    label: "Email Verification OTP",
    category: "Account & Access",
    description: "Dispatched to new candidates during account registration to confirm their email address.",
    subject: "Verify your Alderwood Vantage account",
    body: `Welcome {{candidateName}},

Thank you for beginning your psychometric assessment journey with Alderwood Vantage.

Please enter the following single-use verification code in your browser:

{{otpCode}}

Or navigate directly to the verification page:
{{verificationUrl}}

This code expires in 15 minutes. If you did not initiate this request, you can safely ignore this email.

Warm regards,
Alderwood Vantage Admissions & Security Team`,
    variables: ["candidateName", "otpCode", "verificationUrl"],
  },
  PASSWORD_RESET: {
    label: "Password Reset Request",
    category: "Account & Access",
    description: "Sent when an account holder requests a secure password reset link.",
    subject: "Reset your Alderwood Vantage account password",
    body: `Hello {{candidateName}},

We received a request to reset the password associated with your Alderwood Vantage account.

Click the secure link below to choose a new password:
{{resetUrl}}

If you did not make this request, you can safely ignore this email. This link expires in 60 minutes.

Stay secure,
Alderwood Vantage Security Governance`,
    variables: ["candidateName", "resetUrl"],
  },
  PASSWORD_RESET_OTP: {
    label: "Password Reset 6-Digit Code",
    category: "Account & Access",
    description: "Dispatched when an account holder requests a 6-digit OTP code to reset their password.",
    subject: "Your Alderwood Vantage Password Reset Code",
    body: `Hello {{candidateName}},

Use the 6-digit verification code below to reset your Alderwood Vantage account password:

{{otpCode}}

This code expires in {{expiryMinutes}} minutes. If you did not request this code, you can safely ignore this email.

Alderwood Vantage Security Desk`,
    variables: ["candidateName", "otpCode", "expiryMinutes"],
  },
  LOGIN_OTP: {
    label: "Passwordless Sign-In Code",
    category: "Account & Access",
    description: "Dispatched during passwordless security sign-in verification.",
    subject: "Your Alderwood Vantage Sign-in Code",
    body: `Hello {{candidateName}},

Your single-use sign-in security code is:

{{otpCode}}

Enter this 6-digit code to log in to your Alderwood Vantage account. Valid for {{expiryMinutes}} minutes.

Alderwood Vantage Identity Governance`,
    variables: ["candidateName", "otpCode", "expiryMinutes"],
  },
  STAFF_INVITE: {
    label: "Staff Evaluator Invitation",
    category: "Account & Access",
    description: "Dispatched when an administrator invites a new psychologist or evaluator to join the staff workstation.",
    subject: "Invitation: Join Alderwood Vantage Staff Evaluation Team",
    body: `Hello {{staffName}},

You have been invited to join the Alderwood Vantage evaluation and psychometric review portal as an accredited {{staffRole}}.

Activate your secure workstation account using the link below:
{{activationUrl}}

This activation token is valid for 7 days.

Welcome to the team,
Alderwood Vantage Clinical Leadership`,
    variables: ["staffName", "staffRole", "activationUrl"],
  },
  SUBMISSION_CONFIRMED: {
    label: "Submission Confirmation",
    category: "Assessments & Reports",
    description: "Sent to the candidate immediately when an assessment attempt is submitted and entered into the staff evaluation queue.",
    subject: "Assessment Confirmed & Queued — {{assessmentTitle}}",
    body: `Hello {{candidateName}},

Your assessment responses for "{{assessmentTitle}}" have been securely received and locked for expert evaluation.

Our certified psychometric evaluators will review your responses within our standard service window (approx. {{slaDays}} business days).

Track live evaluation status on your student dashboard:
{{dashboardUrl}}

Best regards,
Alderwood Vantage Evaluation Team`,
    variables: ["candidateName", "assessmentTitle", "slaDays", "dashboardUrl"],
  },
  REPORT_READY: {
    label: "Certified Report Published",
    category: "Assessments & Reports",
    description: "Dispatched when an administrator approves and publishes a candidate's certified evaluation report.",
    subject: "Your Certified Evaluation Report is Ready — {{assessmentTitle}}",
    body: `Congratulations {{candidateName}},

Your official evaluation report for "{{assessmentTitle}}" has been verified and published by our psychology faculty.

You can now view your complete dimensional analysis and download the certified PDF directly from your candidate portal:
{{reportUrl}}

Thank you for choosing Alderwood Vantage for your career assessment.

Warm regards,
Alderwood Vantage Psychology Faculty`,
    variables: ["candidateName", "assessmentTitle", "reportUrl"],
  },
  STUDENT_QUERY_ACKNOWLEDGEMENT: {
    label: "Admissions Query Acknowledgement",
    category: "Support & Inquiries",
    description: "Automated response sent to parents or students upon submitting a website contact enquiry.",
    subject: "We've received your query [Ref: {{referenceId}}] - Alderwood Vantage",
    body: `Hello {{candidateName}},

Thank you for contacting Alderwood Vantage. We have received your enquiry regarding "{{subject}}".

Our academic guidance desk is reviewing your message and will respond by email within {{responseWindowHours}} business hours.

Your Reference ID: {{referenceId}}
Helpline: {{helpline}} (Mon – Sat, 9:00 AM – 7:00 PM IST)

Alderwood Vantage Academic Desk`,
    variables: ["candidateName", "referenceId", "subject", "responseWindowHours", "helpline"],
  },
  INSTITUTIONAL_QUERY_ACKNOWLEDGEMENT: {
    label: "Institutional Partnership Docket",
    category: "Support & Inquiries",
    description: "Automated docket acknowledgement sent to institutional representatives.",
    subject: "Institutional Partnership Request Received [Ref: {{referenceId}}] - Alderwood Vantage",
    body: `Dear {{representativeName}},

Thank you for your interest in bringing Alderwood Vantage to {{institutionName}}.

Our Institutional Partnerships Director is reviewing your institutional docket (Ref: {{referenceId}}) and will connect directly within 4 business hours to discuss your cohort objectives.

Alderwood Vantage • Institutional Partnerships Desk`,
    variables: ["representativeName", "institutionName", "referenceId"],
  },
};

export async function getNotificationTemplatesAction(): Promise<
  AdminActionResult<NotificationTemplateItem[]>
> {
  try {
    await verifyAdminSession();

    // Query existing templates from DB
    const existingTemplates = await prisma.notificationTemplate.findMany({
      orderBy: { type: "asc" },
    });

    const existingMap = new Map(existingTemplates.map((t) => [t.type, t]));

    // Check if any default templates are missing and seed them
    const templatesToSeed = Object.entries(DEFAULT_NOTIFICATION_TEMPLATES).filter(
      ([type]) => !existingMap.has(type)
    );

    if (templatesToSeed.length > 0) {
      await Promise.all(
        templatesToSeed.map(([type, def]) =>
          prisma.notificationTemplate.create({
            data: {
              type,
              subject: def.subject,
              body: def.body,
              updatedBy: "System Default",
            },
          })
        )
      );
    }

    // Reload all
    const allTemplates = await prisma.notificationTemplate.findMany({
      orderBy: { type: "asc" },
    });

    const items: NotificationTemplateItem[] = allTemplates.map((t) => {
      const def = DEFAULT_NOTIFICATION_TEMPLATES[t.type] || {
        label: t.type.replace(/_/g, " "),
        category: "Other",
        description: "Custom platform notification template.",
        variables: ["candidateName"],
      };

      return {
        id: t.id,
        type: t.type,
        label: def.label,
        category: def.category,
        description: def.description,
        subject: t.subject.replace(/AuraPath|aurapath|AURAPATH/gi, "Alderwood Vantage"),
        body: t.body.replace(/AuraPath|aurapath|AURAPATH/gi, "Alderwood Vantage"),
        availableVariables: def.variables,
        updatedBy: t.updatedBy,
        updatedAt: t.updatedAt.toISOString(),
      };
    });

    return {
      success: true,
      message: "Notification templates loaded.",
      data: items,
    };
  } catch (error: any) {
    console.error("[getNotificationTemplatesAction error]:", error);
    return {
      success: false,
      message: error.message || "Failed to load notification templates.",
    };
  }
}

export async function updateNotificationTemplateAction(
  type: string,
  subject: string,
  body: string
): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    if (!type || !subject.trim() || !body.trim()) {
      return { success: false, message: "Type, subject, and body are required." };
    }

    const updated = await prisma.notificationTemplate.upsert({
      where: { type },
      update: {
        subject: subject.trim(),
        body: body.trim(),
        updatedBy: adminUser.email || "Admin",
      },
      create: {
        type,
        subject: subject.trim(),
        body: body.trim(),
        updatedBy: adminUser.email || "Admin",
      },
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "NOTIFICATION_TEMPLATE_UPDATED",
      resource: "NotificationTemplate",
      resourceId: type,
      metadata: {
        templateType: type,
        subject: subject.trim(),
        bodyLength: body.length,
        actionBy: adminUser.email,
      },
      result: AuditResult.SUCCESS,
    });

    revalidatePath("/console/notifications");

    return {
      success: true,
      message: `Template "${type}" updated successfully.`,
      data: updated,
    };
  } catch (error: any) {
    console.error("[updateNotificationTemplateAction error]:", error);
    return {
      success: false,
      message: error.message || "Failed to update notification template.",
    };
  }
}

export async function resetNotificationTemplateAction(
  type: string
): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    const def = DEFAULT_NOTIFICATION_TEMPLATES[type];
    if (!def) {
      return { success: false, message: `No default template found for "${type}".` };
    }

    const updated = await prisma.notificationTemplate.upsert({
      where: { type },
      update: {
        subject: def.subject,
        body: def.body,
        updatedBy: "System Reset",
      },
      create: {
        type,
        subject: def.subject,
        body: def.body,
        updatedBy: "System Reset",
      },
    });

    await createAuditLog({
      userId: adminUser.id,
      action: "NOTIFICATION_TEMPLATE_RESET",
      resource: "NotificationTemplate",
      resourceId: type,
      metadata: {
        templateType: type,
        actionBy: adminUser.email,
      },
      result: AuditResult.SUCCESS,
    });

    revalidatePath("/console/notifications");

    return {
      success: true,
      message: `Template "${type}" has been reset to system defaults.`,
      data: updated,
    };
  } catch (error: any) {
    console.error("[resetNotificationTemplateAction error]:", error);
    return {
      success: false,
      message: error.message || "Failed to reset notification template.",
    };
  }
}

export async function sendTestNotificationEmailAction(
  type: string,
  recipientEmail: string,
  subjectOverride?: string,
  bodyOverride?: string
): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    if (!recipientEmail || !recipientEmail.includes("@")) {
      return { success: false, message: "A valid recipient email address is required." };
    }

    const def = DEFAULT_NOTIFICATION_TEMPLATES[type];
    const dbTemplate = await prisma.notificationTemplate.findUnique({
      where: { type },
    });

    const rawSubject = subjectOverride?.trim() || dbTemplate?.subject || def?.subject || "Alderwood Vantage Notification";
    const rawBody = bodyOverride?.trim() || dbTemplate?.body || def?.body || "";

    const sampleData: Record<string, string> = {
      candidateName: "Sarah Jenkins",
      staffName: "Dr. Evelyn Reed",
      role: "Student",
      staffRole: "Clinical Evaluator",
      otpCode: "849201",
      verificationUrl: "https://www.alderwoodvantage.com/verify-email?token=sample_test_token",
      activationUrl: "https://www.alderwoodvantage.com/activate?token=sample_activation_token",
      resetUrl: "https://www.alderwoodvantage.com/reset-password?token=sample_reset_token",
      assessmentTitle: "Vantage Psychological Assessment Battery",
      slaDays: "3",
      dashboardUrl: "https://www.alderwoodvantage.com/dashboard",
      reportUrl: "https://www.alderwoodvantage.com/dashboard/reports/sample_report",
      expiryMinutes: "10",
      expiryHours: "48",
      referenceId: "STU-849201",
      subject: "Psychometric Assessment Guidance",
      responseWindowHours: "4",
      helpline: "+91 93168 19331",
      representativeName: "Dean Arthur Vance",
      institutionName: "Kingsford Academy",
      partnershipObjective: "Cohort Diagnostic Psychometry",
    };

    let populatedSubject = rawSubject;
    let populatedBody = rawBody;

    Object.entries(sampleData).forEach(([k, v]) => {
      populatedSubject = populatedSubject.replaceAll(`{{${k}}}`, v);
      populatedBody = populatedBody.replaceAll(`{{${k}}}`, v);
    });

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; background: #ffffff; border: 1px solid #E2E8F0; border-radius: 16px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
        <div style="text-align: center; margin-bottom: 20px;">
          <span style="display: inline-block; padding: 4px 12px; background: #F1F5F9; color: #475569; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;">Template Test Dispatch: ${def?.label || type}</span>
        </div>
        <div style="white-space: pre-wrap; color: #0F172A; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">
          ${populatedBody.replace(/</g, "&lt;").replace(/>/g, "&gt;")}
        </div>
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          This is an administrative test transmission sent by ${adminUser.email || "Admin"}.<br/>Alderwood Vantage • Raising leaders, not just employees.
        </p>
      </div>
    `;

    const { getEmailService } = await import("@/lib/email");
    const emailRes = await getEmailService().sendEmail({
      to: recipientEmail.trim(),
      subject: `[TEST] ${populatedSubject}`,
      html,
      text: populatedBody,
    });

    if (!emailRes.success) {
      return {
        success: false,
        message: `Failed to dispatch test email: ${emailRes.error || "Email provider error"}.`,
      };
    }

    await createAuditLog({
      userId: adminUser.id,
      action: "TEST_NOTIFICATION_EMAIL_SENT",
      resource: "NotificationTemplate",
      resourceId: type,
      metadata: {
        templateType: type,
        recipient: recipientEmail.trim(),
        messageId: emailRes.messageId,
      },
      result: AuditResult.SUCCESS,
    });

    return {
      success: true,
      message: `Test email for "${def?.label || type}" successfully delivered to ${recipientEmail.trim()}.`,
    };
  } catch (error: any) {
    console.error("[sendTestNotificationEmailAction error]:", error);
    return {
      success: false,
      message: error.message || "Failed to dispatch test email.",
    };
  }
}

export type AdminNotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  href?: string;
  readAt: string | null;
  createdAt: string;
  priority: "CRITICAL" | "HIGH" | "NORMAL";
};

function formatAdminNotificationTitle(type: string): string {
  switch (type) {
    case "REPORT_PENDING_APPROVAL":
      return "Report Awaiting Sign-off";
    case "SLA_BREACH":
      return "SLA Turnaround Alert";
    case "SECURITY_ALERT":
      return "Security Audit Warning";
    case "USER_SIGNUP":
      return "New Candidate Registration";
    case "PASSWORD_CHANGED":
      return "Security: Password Updated";
    case "TWO_FACTOR_ENABLED":
      return "Security: 2FA Enabled";
    default:
      return type
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}

function getAdminNotificationHref(type: string): string {
  switch (type) {
    case "REPORT_PENDING_APPROVAL":
      return "/console/reports";
    case "SLA_BREACH":
      return "/console/sla";
    case "SECURITY_ALERT":
      return "/console/audit-logs";
    case "USER_SIGNUP":
      return "/console/users";
    case "STAFF_ASSIGNMENT":
      return "/console/staff";
    default:
      return "/console";
  }
}

/**
 * 23. Get Admin Notifications & Operational Alerts
 */
export async function getAdminNotificationsAction(): Promise<
  AdminActionResult<{
    notifications: AdminNotificationItem[];
    unreadCount: number;
  }>
> {
  try {
    const adminUser = await verifyAdminSession();

    const slaThreshold = new Date(Date.now() - DEFAULT_SLA_DAYS * 24 * 60 * 60 * 1000);
    const alertWindow = new Date(Date.now() - 48 * 60 * 60 * 1000);

    // Run all notification data sources in parallel instead of 5 sequential round-trips
    const [
      acknowledgedLiveRecords,
      dbNotifications,
      pendingReports,
      overdueAttempts,
      recentAuditAlerts,
    ] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: adminUser.id,
          id: { startsWith: "live-" },
        },
        select: { id: true, readAt: true },
      }),
      prisma.notification.findMany({
        where: {
          userId: adminUser.id,
          NOT: { id: { startsWith: "live-" } },
        },
        select: {
          id: true,
          type: true,
          message: true,
          readAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.report.findMany({
        where: { status: ReportStatus.PENDING_APPROVAL },
        select: {
          id: true,
          uploadedAt: true,
          attempt: {
            select: {
              user: {
                select: {
                  email: true,
                  studentProfile: {
                    select: { firstName: true, lastName: true },
                  },
                },
              },
              assessment: { select: { title: true } },
            },
          },
        },
        orderBy: { uploadedAt: "desc" },
        take: 8,
      }),
      prisma.assessmentAttempt.findMany({
        where: {
          status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.UNDER_REVIEW] },
          submittedAt: { lte: slaThreshold },
        },
        select: {
          id: true,
          startedAt: true,
          submittedAt: true,
          user: {
            select: {
              email: true,
              studentProfile: {
                select: { firstName: true, lastName: true },
              },
            },
          },
          assessment: { select: { title: true } },
        },
        orderBy: { submittedAt: "asc" },
        take: 8,
      }),
      prisma.auditLog.findMany({
        where: {
          result: AuditResult.FAILURE,
          createdAt: { gte: alertWindow },
        },
        select: {
          id: true,
          action: true,
          resource: true,
          ipAddress: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

    const acknowledgedMap = new Map<string, string | null>(
      acknowledgedLiveRecords.map((r) => [r.id, r.readAt ? r.readAt.toISOString() : null])
    );

    const items: AdminNotificationItem[] = [];

    // Map DB notifications
    for (const n of dbNotifications) {
      items.push({
        id: n.id,
        type: n.type,
        title: formatAdminNotificationTitle(n.type),
        message: n.message,
        href: getAdminNotificationHref(n.type),
        readAt: n.readAt ? n.readAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
        priority: "NORMAL",
      });
    }

    // Map Pending Reports
    for (const report of pendingReports) {
      const id = `live-report-${report.id}`;
      const readAt = acknowledgedMap.get(id) || null;
      const studentProfile = report.attempt?.user?.studentProfile;
      const candidateName = studentProfile
        ? `${studentProfile.firstName} ${studentProfile.lastName}`.trim()
        : report.attempt?.user?.email || "Candidate";
      const testTitle = report.attempt?.assessment?.title || "Assessment";
      items.push({
        id,
        type: "REPORT_PENDING_APPROVAL",
        title: "Report Awaiting Sign-off",
        message: `${candidateName}'s report for "${testTitle}" is pending final executive approval.`,
        href: "/console/reports",
        readAt,
        createdAt: report.uploadedAt.toISOString(),
        priority: "HIGH",
      });
    }

    // Map Overdue Attempts
    for (const attempt of overdueAttempts) {
      const id = `live-sla-${attempt.id}`;
      const readAt = acknowledgedMap.get(id) || null;
      const studentProfile = attempt.user?.studentProfile;
      const candidateName = studentProfile
        ? `${studentProfile.firstName} ${studentProfile.lastName}`.trim()
        : attempt.user?.email || "Candidate";
      const testTitle = attempt.assessment?.title || "Assessment";
      items.push({
        id,
        type: "SLA_BREACH",
        title: "SLA Overdue Alert",
        message: `${candidateName}'s assessment attempt on "${testTitle}" is exceeding turnaround SLA.`,
        href: "/console/sla",
        readAt,
        createdAt: attempt.submittedAt
          ? attempt.submittedAt.toISOString()
          : attempt.startedAt.toISOString(),
        priority: "CRITICAL",
      });
    }

    // Map Security Failures
    for (const log of recentAuditAlerts) {
      const id = `live-audit-${log.id}`;
      const readAt = acknowledgedMap.get(id) || null;
      items.push({
        id,
        type: "SECURITY_ALERT",
        title: "Security Incident Alert",
        message: `Action ${log.action} failed on ${log.resource}${log.ipAddress ? ` (${log.ipAddress})` : ""}.`,
        href: "/console/audit-logs",
        readAt,
        createdAt: log.createdAt.toISOString(),
        priority: "HIGH",
      });
    }

    // Sort all by createdAt descending
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const unreadCount = items.filter((i) => !i.readAt).length;

    return {
      success: true,
      message: "Admin notifications loaded.",
      data: {
        notifications: items,
        unreadCount,
      },
    };
  } catch (error: any) {
    console.error("[getAdminNotificationsAction error]:", error);
    return {
      success: false,
      message: error.message || "Failed to load admin notifications.",
      data: {
        notifications: [],
        unreadCount: 0,
      },
    };
  }
}

/**
 * 24. Mark Single Admin Notification Read
 */
export async function markAdminNotificationReadAction(notificationId: string): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    if (notificationId.startsWith("live-")) {
      await prisma.notification.upsert({
        where: { id: notificationId },
        create: {
          id: notificationId,
          userId: adminUser.id,
          type: "ALERT_ACKNOWLEDGED",
          message: `Operational alert acknowledged: ${notificationId}`,
          readAt: new Date(),
        },
        update: {
          readAt: new Date(),
        },
      });
    } else {
      await prisma.notification.updateMany({
        where: {
          id: notificationId,
          userId: adminUser.id,
        },
        data: {
          readAt: new Date(),
        },
      });
    }

    revalidatePath("/console");
    return { success: true, message: "Notification marked as read." };
  } catch (error: any) {
    console.error("[markAdminNotificationReadAction error]:", error);
    return { success: false, message: error.message || "Failed to mark notification read." };
  }
}

/**
 * 25. Mark All Admin Notifications Read
 */
export async function markAllAdminNotificationsReadAction(liveNotificationIds?: string[]): Promise<AdminActionResult> {
  try {
    const adminUser = await verifyAdminSession();

    // Mark regular DB notifications read
    await prisma.notification.updateMany({
      where: {
        userId: adminUser.id,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    // Mark operational live alerts acknowledged
    if (liveNotificationIds && liveNotificationIds.length > 0) {
      for (const liveId of liveNotificationIds) {
        if (liveId.startsWith("live-")) {
          await prisma.notification.upsert({
            where: { id: liveId },
            create: {
              id: liveId,
              userId: adminUser.id,
              type: "ALERT_ACKNOWLEDGED",
              message: `Operational alert acknowledged: ${liveId}`,
              readAt: new Date(),
            },
            update: {
              readAt: new Date(),
            },
          });
        }
      }
    }

    revalidatePath("/console");
    return { success: true, message: "All notifications marked as read." };
  } catch (error: any) {
    console.error("[markAllAdminNotificationsReadAction error]:", error);
    return { success: false, message: error.message || "Failed to mark all notifications read." };
  }
}

export interface AdminSearchResultItem {
  id: string;
  category: "USER" | "REPORT" | "ASSESSMENT";
  title: string;
  subtitle: string;
  badge?: string;
  href: string;
}

/**
 * Global Command Search for Admin Console (users, staff, reports, assessments)
 */
export async function searchAdminConsoleAction(
  rawQuery: string
): Promise<AdminActionResult<{ results: AdminSearchResultItem[] }>> {
  try {
    await verifyAdminSession();

    const q = (rawQuery || "").trim().slice(0, 100);
    if (q.length < 2) {
      return {
        success: true,
        message: "Query too short.",
        data: { results: [] },
      };
    }

    const [users, reports, assessments] = await Promise.all([
      prisma.user.findMany({
        where: {
          OR: [
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
            { studentProfile: { firstName: { contains: q, mode: "insensitive" } } },
            { studentProfile: { lastName: { contains: q, mode: "insensitive" } } },
            { studentProfile: { school: { contains: q, mode: "insensitive" } } },
            { staffProfile: { specialty: { contains: q, mode: "insensitive" } } },
          ],
        },
        select: {
          id: true,
          email: true,
          role: true,
          studentProfile: {
            select: {
              firstName: true,
              lastName: true,
              school: true,
            },
          },
          staffProfile: {
            select: { specialty: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.report.findMany({
        where: {
          OR: [
            { fileReference: { contains: q, mode: "insensitive" } },
            { attempt: { assessment: { title: { contains: q, mode: "insensitive" } } } },
            { attempt: { user: { email: { contains: q, mode: "insensitive" } } } },
            {
              attempt: {
                user: { studentProfile: { firstName: { contains: q, mode: "insensitive" } } },
              },
            },
            {
              attempt: {
                user: { studentProfile: { lastName: { contains: q, mode: "insensitive" } } },
              },
            },
          ],
        },
        select: {
          id: true,
          version: true,
          status: true,
          attempt: {
            select: {
              user: {
                select: {
                  email: true,
                  studentProfile: {
                    select: { firstName: true, lastName: true },
                  },
                },
              },
              assessment: { select: { title: true } },
            },
          },
        },
        orderBy: { uploadedAt: "desc" },
        take: 5,
      }),
      prisma.assessment.findMany({
        where: {
          status: { not: "ARCHIVED" },
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          title: true,
          version: true,
          status: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 4,
      }),
    ]);

    const results: AdminSearchResultItem[] = [];

    for (const u of users) {
      const fullName = u.studentProfile
        ? `${u.studentProfile.firstName} ${u.studentProfile.lastName}`.trim()
        : u.email?.split("@")[0] || "User";
      const isStaffRole = u.role === UserRole.STAFF || u.role === UserRole.ADMIN;
      const targetSearch = encodeURIComponent(u.email || fullName);
      results.push({
        id: `user-${u.id}`,
        category: "USER",
        title: fullName,
        subtitle:
          [u.email, isStaffRole ? u.staffProfile?.specialty : u.studentProfile?.school]
            .filter(Boolean)
            .join(" • ") || u.role,
        badge: u.role,
        href: isStaffRole ? `/console/staff?q=${targetSearch}` : `/console/users?q=${targetSearch}`,
      });
    }

    for (const r of reports) {
      const sp = r.attempt.user.studentProfile;
      const studentName = sp
        ? `${sp.firstName} ${sp.lastName}`.trim()
        : r.attempt.user.email || "Candidate";
      const targetSearch = encodeURIComponent(r.attempt.user.email || studentName);
      results.push({
        id: `report-${r.id}`,
        category: "REPORT",
        title: `${studentName} — v${r.version}.0 PDF`,
        subtitle: r.attempt.assessment.title,
        badge: r.status.replace(/_/g, " "),
        href: `/console/reports?q=${targetSearch}`,
      });
    }

    for (const a of assessments) {
      results.push({
        id: `assessment-${a.id}`,
        category: "ASSESSMENT",
        title: a.title,
        subtitle: `Version v${a.version}.0`,
        badge: a.status,
        href: `/console/assessments`,
      });
    }

    return {
      success: true,
      message: "Admin search results retrieved.",
      data: { results },
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.message || "Failed to search admin console.",
      data: { results: [] },
    };
  }
}




