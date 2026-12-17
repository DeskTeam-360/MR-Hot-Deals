export type AdminUser = {
  uid: string; email: string | null; displayName: string | null; phone: string | null; disabled: boolean; trashed?: boolean;
  role: string; storeId: string | null; providers: string[]; createdAt: string; lastSignIn: string | null; deviceCount: number;
};
