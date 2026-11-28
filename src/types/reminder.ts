export interface Reminder {
  id: string;
  bookmarkId: string;
  notificationId: string;
  message: string;
  scheduledAt: number;
  createdAt: number;
}

export type NewReminderInput = Omit<Reminder, 'id' | 'createdAt'>;
