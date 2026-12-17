import { api } from "./api";

export type OrgUnit = {
  id: number;
  name: string;
  type: "UNIVERSITY" | "ADMIN_UNIT" | "FACULTY" | "DEPARTMENT";
  parentId: number | null;
  parent?: OrgUnit | null;
  children?: OrgUnit[];
};

export type Supervisor = {
  id: number;
  fullName: string;
  email: string;
  universityId: string;
  role: "SUPERVISOR";
  orgUnitId: number | null;
  positionTitle: string | null;
  hierarchyLevel: number;
  orgUnit?: OrgUnit | null;
};

export type ForwardingRecord = {
  id: number;
  requestId: number;
  fromSupervisorId: number;
  toSupervisorId: number;
  durationMinutes: number;
  note: string | null;
  status: "PENDING_ACCEPTANCE" | "ACCEPTED" | "REJECTED" | "RESOLVED" | "OVERDUE";
  forwardedAt: string;
  acceptedAt: string | null;
  deadlineAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  isOverdue: boolean;
  requestedDurationMinutes?: number | null;
  timeObjectionReason?: string | null;
  timeObjectionStatus?: "PENDING" | "APPROVED" | "REJECTED" | null;
  request?: {
    id: number;
    referenceCode: string;
    requestType: string;
    department: string;
    details: string;
    status: string;
    user?: { fullName: string; faculty: string | null };
  };
  fromSupervisor?: { fullName: string; positionTitle: string | null };
  toSupervisor?: { fullName: string; positionTitle: string | null };
};

export type AppNotification = {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  requestId: number | null;
  isRead: boolean;
  createdAt: string;
};

export type ActivityLogItem = {
  id: number;
  requestId: number;
  actorId: number;
  action: string;
  details: string | null;
  createdAt: string;
  actor?: { fullName: string; positionTitle: string | null };
};

export const orgApi = {
  getUnits: () => api<OrgUnit[]>("/api/org/units"),
  createUnit: (data: { name: string; type: string; parentId?: number | null }) =>
    api<OrgUnit>("/api/org/units", { method: "POST", json: data }),
  deleteUnit: (id: number) => api<void>(`/api/org/units/${id}`, { method: "DELETE" }),

  getSupervisors: () => api<Supervisor[]>("/api/org/supervisors"),
  createSupervisor: (data: {
    fullName: string;
    email: string;
    password: string;
    orgUnitId?: number | null;
    positionTitle?: string;
    hierarchyLevel?: number;
  }) => api<Supervisor>("/api/org/supervisors", { method: "POST", json: data }),
  deleteSupervisor: (id: number) => api<void>(`/api/org/supervisors/${id}`, { method: "DELETE" }),

  forwardRequest: (
    requestId: number,
    data: { toSupervisorId: number; durationMinutes: number; note?: string },
  ) => api<ForwardingRecord>(`/api/requests/${requestId}/forward`, { method: "POST", json: data }),

  getMyForwards: () => api<ForwardingRecord[]>("/api/forwards/mine"),
  acceptForward: (id: number) => api<ForwardingRecord>(`/api/forwards/${id}/accept`, { method: "POST" }),
  rejectForward: (id: number, rejectionReason: string) =>
    api<ForwardingRecord>(`/api/forwards/${id}/reject`, { method: "POST", json: { rejectionReason } }),
  resolveForward: (id: number, resolutionNote: string) =>
    api<{ message: string }>(`/api/forwards/${id}/resolve`, { method: "POST", json: { resolutionNote } }),

  getRequestHistory: (requestId: number) => api<ActivityLogItem[]>(`/api/requests/${requestId}/history`),
  getNotifications: () => api<AppNotification[]>("/api/notifications"),
  requestExtension: (id: number, data: { requestedDurationMinutes: number; reason?: string }) =>
    api<ForwardingRecord>(`/api/forwards/${id}/request-extension`, { method: "POST", json: data }),
  respondExtension: (id: number, approve: boolean) =>
    api<ForwardingRecord>(`/api/forwards/${id}/respond-extension`, { method: "POST", json: { approve } }),
    getRequestTracking: (requestId: number) =>
    api<StudentTrackingView>(`/api/requests/${requestId}/tracking`),
  updateRequestStage: (requestId: number, stage: StageCode, note?: string) =>
    api(`/api/requests/${requestId}/stage`, { method: "POST", json: { stage, note } }),
  getSupervisorChat: (requestId: number) =>
    api<SupervisorChatMessage[]>(`/api/requests/${requestId}/supervisor-chat`),
  sendSupervisorChat: (requestId: number, body: string) =>
    api<SupervisorChatMessage>(`/api/requests/${requestId}/supervisor-chat`, { method: "POST", json: { body } }),
  markSupervisorChatRead: (requestId: number) =>
    api<void>(`/api/requests/${requestId}/supervisor-chat/read`, { method: "POST" }),
  markNotificationRead: (id: number) => api<void>(`/api/notifications/${id}/read`, { method: "PATCH" }),
};

export type StageCode =
  | "SUBMITTED" | "FORWARDED" | "ACCEPTED" | "UNDER_REVIEW"
  | "IN_PROGRESS" | "WAITING_INFO" | "RESOLVED" | "CLOSED";

export type StageHistoryItem = {
  id: number;
  stage: StageCode;
  note?: string | null;
  enteredAt: string;
  exitedAt?: string | null;
  durationSeconds?: number | null;
  changedBy?: { id: number; fullName: string; positionTitle?: string | null; role: string } | null;
};

export type SupervisorChatMessage = {
  id: number;
  requestId: number;
  senderId: number;
  senderRole: string;
  body: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  sender: { id: number; fullName: string; positionTitle?: string | null; role: string };
};

export type StudentTrackingView = {
  id: number;
  referenceCode: string;
  details: string;
  currentStage: StageCode;
  responsibleAcceptedAt?: string | null;
  responsibleSupervisor?: { id: number; fullName: string; positionTitle?: string | null; email: string } | null;
  chatUnlocked: boolean;
  student?: { id: number; fullName: string; email: string } | null;
  stageHistory: StageHistoryItem[];
};