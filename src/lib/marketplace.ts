import { supabase } from './supabase';
import { getVisitorId } from './analytics-utils';
import type { Drug, PurchaseWithDrug } from '../types';

// Type bypass for marketplace tables (will exist after migration)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

// ============================================================================
// DRUG INFORMATION FUNCTIONS
// ============================================================================

/**
 * Gets the price of a specific drug by name
 */
export async function get_price(drugName: string): Promise<number | null> {
  try {
    const { data, error } = await db
      .from('drugs')
      .select('price')
      .ilike('name', drugName)
      .single();

    if (error) {
      console.error('Error getting drug price:', error);
      return null;
    }

    return data?.price ?? null;
  } catch (error) {
    console.error('Error in get_price:', error);
    return null;
  }
}

/**
 * Gets the side effects of a specific drug by name
 */
export async function get_side_effects(drugName: string): Promise<string[] | null> {
  try {
    const { data, error } = await db
      .from('drugs')
      .select('side_effects')
      .ilike('name', drugName)
      .single();

    if (error) {
      console.error('Error getting side effects:', error);
      return null;
    }

    return data?.side_effects ?? null;
  } catch (error) {
    console.error('Error in get_side_effects:', error);
    return null;
  }
}

/**
 * Gets the diseases treated by a specific drug by name
 */
export async function get_diseases_treated(drugName: string): Promise<string[] | null> {
  try {
    const { data, error} = await db
      .from('drugs')
      .select('diseases_treated')
      .ilike('name', drugName)
      .single();

    if (error) {
      console.error('Error getting diseases treated:', error);
      return null;
    }

    return data?.diseases_treated ?? null;
  } catch (error) {
    console.error('Error in get_diseases_treated:', error);
    return null;
  }
}

/**
 * Gets the current stock level of a specific drug by name
 */
export async function get_drug_stock(drugName: string): Promise<number | null> {
  try {
    const { data, error } = await db
      .from('drugs')
      .select('stock')
      .ilike('name', drugName)
      .single();

    if (error) {
      console.error('Error getting drug stock:', error);
      return null;
    }

    return data?.stock ?? null;
  } catch (error) {
    console.error('Error in get_drug_stock:', error);
    return null;
  }
}

/**
 * Gets all available drugs in the marketplace
 */
export async function get_all_drugs(): Promise<Drug[]> {
  try {
    const { data, error } = await db
      .from('drugs')
      .select('*')
      .order('name');

    if (error) {
      console.error('Error getting all drugs:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in get_all_drugs:', error);
    return [];
  }
}

// ============================================================================
// SEARCH FUNCTIONS
// ============================================================================

/**
 * Lists all drugs that have a specific side effect
 */
export async function list_drugs_by_side_effect(sideEffect: string): Promise<Drug[]> {
  try {
    const { data, error } = await db
      .from('drugs')
      .select('*')
      .contains('side_effects', [sideEffect]);

    if (error) {
      console.error('Error listing drugs by side effect:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in list_drugs_by_side_effect:', error);
    return [];
  }
}

/**
 * Lists all drugs that treat a specific disease
 */
export async function list_drugs_by_disease(disease: string): Promise<Drug[]> {
  try {
    const { data, error } = await db
      .from('drugs')
      .select('*')
      .contains('diseases_treated', [disease]);

    if (error) {
      console.error('Error listing drugs by disease:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in list_drugs_by_disease:', error);
    return [];
  }
}

/**
 * Searches drugs by name (case-insensitive partial match)
 */
export async function search_drugs(searchTerm: string): Promise<Drug[]> {
  try {
    const { data, error } = await db
      .from('drugs')
      .select('*')
      .ilike('name', `%${searchTerm}%`);

    if (error) {
      console.error('Error searching drugs:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in search_drugs:', error);
    return [];
  }
}

// ============================================================================
// USER MANAGEMENT FUNCTIONS
// ============================================================================

/**
 * Gets the current user's ID using browser fingerprinting
 * Reuses the existing analytics system's visitor ID
 */
export async function get_user_id(): Promise<string> {
  return await getVisitorId();
}

/**
 * Gets the user's current token balance, creating the user if they are new
 */
export async function get_user_balance(userId?: string): Promise<number | null> {
  try {
    const userIdToUse = userId || await getVisitorId();

    const { data, error } = await db.rpc('marketplace_balance', { p_user_id: userIdToUse });

    if (error) {
      console.error('Error getting user balance:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error in get_user_balance:', error);
    return null;
  }
}

// ============================================================================
// PURCHASE FUNCTIONS
// ============================================================================

/**
 * Gets purchase history with drug details
 */
export async function get_purchase_history_with_drugs(userId?: string): Promise<PurchaseWithDrug[]> {
  try {
    const userIdToUse = userId || await getVisitorId();

    const { data, error } = await db.rpc('purchase_history', { p_user_id: userIdToUse });

    if (error) {
      console.error('Error getting purchase history with drugs:', error);
      return [];
    }

    return (data as PurchaseWithDrug[]) || [];
  } catch (error) {
    console.error('Error in get_purchase_history_with_drugs:', error);
    return [];
  }
}
