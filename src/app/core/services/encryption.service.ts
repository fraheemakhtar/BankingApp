import { Injectable } from '@angular/core';
import * as CryptoJS from 'crypto-js';

@Injectable({
  providedIn: 'root'
})
export class EncryptionService {
  // In production, this should be stored securely (environment variable, key vault, etc.)
  // NEVER hardcode keys in production code
  private readonly SECRET_KEY = 'BankingApp2026SecureKey!@#$%^&*()';
  
  constructor() {}

  /**
   * Encrypts data using AES-256 encryption
   * @param data - Plain text data to encrypt
   * @returns Encrypted string
   */
  encrypt(data: string): string {
    try {
      return CryptoJS.AES.encrypt(data, this.SECRET_KEY).toString();
    } catch (error) {
      console.error('Encryption failed:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decrypts AES-256 encrypted data
   * @param encryptedData - Encrypted string
   * @returns Decrypted plain text
   */
  decrypt(encryptedData: string): string {
    try {
      const bytes = CryptoJS.AES.decrypt(encryptedData, this.SECRET_KEY);
      const decrypted = bytes.toString(CryptoJS.enc.Utf8);
      
      if (!decrypted) {
        throw new Error('Decryption resulted in empty string');
      }
      
      return decrypted;
    } catch (error) {
      console.error('Decryption failed:', error);
      throw new Error('Failed to decrypt data');
    }
  }

  /**
   * Encrypts an object by converting it to JSON first
   * @param obj - Object to encrypt
   * @returns Encrypted string
   */
  encryptObject<T>(obj: T): string {
    const jsonString = JSON.stringify(obj);
    return this.encrypt(jsonString);
  }

  /**
   * Decrypts data and parses it as JSON object
   * @param encryptedData - Encrypted string
   * @returns Parsed object
   */
  decryptObject<T>(encryptedData: string): T {
    const decrypted = this.decrypt(encryptedData);
    return JSON.parse(decrypted) as T;
  }

  /**
   * Hashes data using SHA-256
   * @param data - Data to hash
   * @returns Hash string
   */
  hash(data: string): string {
    return CryptoJS.SHA256(data).toString();
  }

  /**
   * Creates HMAC signature for data integrity verification
   * @param data - Data to sign
   * @returns HMAC signature
   */
  createHMAC(data: string): string {
    return CryptoJS.HmacSHA256(data, this.SECRET_KEY).toString();
  }

  /**
   * Verifies HMAC signature
   * @param data - Original data
   * @param signature - HMAC signature to verify
   * @returns True if signature is valid
   */
  verifyHMAC(data: string, signature: string): boolean {
    const computedSignature = this.createHMAC(data);
    return computedSignature === signature;
  }

  /**
   * Generates a random encryption key
   * @param length - Length of the key (default: 32)
   * @returns Random key string
   */
  generateKey(length: number = 32): string {
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Encrypts sensitive account information
   * @param accountNumber - Account number to encrypt
   * @returns Encrypted account number
   */
  encryptAccountNumber(accountNumber: string): string {
    return this.encrypt(accountNumber);
  }

  /**
   * Decrypts account number
   * @param encryptedAccountNumber - Encrypted account number
   * @returns Decrypted account number
   */
  decryptAccountNumber(encryptedAccountNumber: string): string {
    return this.decrypt(encryptedAccountNumber);
  }

  /**
   * Masks sensitive data (e.g., account numbers)
   * @param data - Data to mask
   * @param visibleChars - Number of characters to show at the end
   * @returns Masked string
   */
  maskSensitiveData(data: string, visibleChars: number = 4): string {
    if (data.length <= visibleChars) {
      return '*'.repeat(data.length);
    }
    const masked = '*'.repeat(data.length - visibleChars);
    return masked + data.slice(-visibleChars);
  }

  /**
   * Securely compares two strings to prevent timing attacks
   * @param a - First string
   * @param b - Second string
   * @returns True if strings are equal
   */
  secureCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }
    
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    
    return result === 0;
  }
}
