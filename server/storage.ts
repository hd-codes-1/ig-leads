import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq, and, ilike, or } from "drizzle-orm";
import { type User, type InsertUser, type Lead, type InsertLead, users, leads } from "@shared/schema";

// Direct Supabase connection - for production you'd use environment variables
const DATABASE_URL = `postgresql://postgres.rtpbrrjaehnnpvlxgoqu:${process.env.SUPABASE_PASSWORD || 'password'}@aws-0-us-west-1.pooler.supabase.com:6543/postgres`;

const sql = postgres(DATABASE_URL);
const db = drizzle(sql);

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Lead methods
  getLeads(userId: string, filters?: {
    keyword?: string;
    niche?: string;
    location?: string;
  }): Promise<Lead[]>;
  createLead(lead: InsertLead & { userId: string }): Promise<Lead>;
  updateLead(id: string, lead: Partial<InsertLead>): Promise<Lead | undefined>;
  deleteLead(id: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email));
    return result[0];
  }

  async createUser(user: InsertUser): Promise<User> {
    const result = await db.insert(users).values(user).returning();
    return result[0];
  }

  async getLeads(userId: string, filters?: {
    keyword?: string;
    niche?: string;
    location?: string;
  }): Promise<Lead[]> {
    let query = db.select().from(leads).where(eq(leads.userId, userId));

    if (filters) {
      const conditions = [eq(leads.userId, userId)];

      if (filters.keyword) {
        conditions.push(
          or(
            ilike(leads.companyName, `%${filters.keyword}%`),
            ilike(leads.contactName, `%${filters.keyword}%`),
            ilike(leads.email, `%${filters.keyword}%`),
            ilike(leads.website, `%${filters.keyword}%`)
          )!
        );
      }

      if (filters.niche) {
        conditions.push(eq(leads.niche, filters.niche));
      }

      if (filters.location) {
        conditions.push(ilike(leads.location, `%${filters.location}%`));
      }

      query = db.select().from(leads).where(and(...conditions));
    }

    return await query;
  }

  async createLead(lead: InsertLead & { userId: string }): Promise<Lead> {
    const result = await db.insert(leads).values(lead).returning();
    return result[0];
  }

  async updateLead(id: string, lead: Partial<InsertLead>): Promise<Lead | undefined> {
    const result = await db.update(leads).set(lead).where(eq(leads.id, id)).returning();
    return result[0];
  }

  async deleteLead(id: string): Promise<boolean> {
    const result = await db.delete(leads).where(eq(leads.id, id));
    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();
