import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { ReportStatus, UserRole } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { StorageService } from "@/lib/storage";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const ref = searchParams.get("ref");
  const exp = searchParams.get("exp");
  const sig = searchParams.get("sig");
  const reportId = searchParams.get("reportId");
  const fileReferenceParam = searchParams.get("fileReference");

  let targetRef: string | null = null;
  let authorizedBySession = false;

  // 1. Validate signed URL parameters if provided
  if (ref && exp && sig) {
    if (StorageService.verifySignedUrl(ref, exp, sig)) {
      targetRef = ref;
    } else if (!reportId) {
      return NextResponse.json(
        { error: "Signed download link is invalid or has expired." },
        { status: 403 }
      );
    }
  }

  // 2. Fallback / primary session-authenticated lookup via reportId or fileReference
  if (!targetRef && (reportId || fileReferenceParam)) {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const role = session.user.role as UserRole;
    const isStaffOrAdmin = role === UserRole.ADMIN || role === UserRole.STAFF;

    if (reportId) {
      const report = await prisma.report.findUnique({
        where: { id: reportId },
        select: { id: true, studentId: true, status: true, fileReference: true },
      });

      if (!report) {
        return NextResponse.json({ error: "Report record not found." }, { status: 404 });
      }

      if (!isStaffOrAdmin) {
        const isOwner = report.studentId === session.user.id;
        if (!isOwner || report.status !== ReportStatus.PUBLISHED) {
          return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }
      }

      targetRef = report.fileReference;
      authorizedBySession = true;
    } else if (fileReferenceParam) {
      if (isStaffOrAdmin) {
        targetRef = fileReferenceParam;
        authorizedBySession = true;
      } else {
        const report = await prisma.report.findFirst({
          where: {
            fileReference: fileReferenceParam,
            studentId: session.user.id,
            status: ReportStatus.PUBLISHED,
          },
          select: { fileReference: true },
        });
        if (!report) {
          return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }
        targetRef = report.fileReference;
        authorizedBySession = true;
      }
    }
  }

  if (!targetRef) {
    return NextResponse.json(
      { error: "Missing signed URL or report parameters." },
      { status: 400 }
    );
  }

  // Ensure direct fileReference was authorized either via valid signature or authenticated session
  if (!authorizedBySession && (!ref || !exp || !sig)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const fileBuffer = await StorageService.getReportBuffer(targetRef);
  if (!fileBuffer) {
    return NextResponse.json({ error: "Report file not found." }, { status: 404 });
  }

  const safeFilename = path.basename(targetRef).replace(/[^a-zA-Z0-9._-]/g, "_") || "report.pdf";

  return new NextResponse(new Uint8Array(fileBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeFilename}"`,
      "Cache-Control": "private, no-cache, no-store, must-revalidate",
    },
  });
}
