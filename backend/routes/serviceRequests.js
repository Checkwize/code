import express from 'express';
import { db } from '../firebaseAdmin.js';
import { authenticateToken, requireSuperAdmin } from '../middleware/auth.js';
import { getStorage } from 'firebase-admin/storage';

const router = express.Router();

// Delete service request and associated documents
router.delete('/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get the service request document first to extract document URLs
    const serviceRequestRef = db.collection('serviceRequests').doc(id);
    const serviceRequestDoc = await serviceRequestRef.get();
    
    if (!serviceRequestDoc.exists) {
      return res.status(404).json({ message: 'Service request not found' });
    }
    
    const serviceRequestData = serviceRequestDoc.data();
    
    // Extract all document URLs from the service request
    const documentUrls = [];
    Object.entries(serviceRequestData).forEach(([key, value]) => {
      // Skip metadata fields
      if (['userId', 'status', 'serviceKey', 'createdAt', 'reviewedAt', 'reviewedBy', 'notes', 'remarks'].includes(key)) {
        return;
      }
      
      if (Array.isArray(value)) {
        value.forEach(item => {
          if (typeof item === 'string' && (item.startsWith('http') || item.includes('firebasestorage'))) {
            documentUrls.push(item);
          }
        });
      } else if (typeof value === 'string' && (value.startsWith('http') || value.includes('firebasestorage'))) {
        documentUrls.push(value);
      }
    });
    
    // Delete documents from Firebase Storage
    const storage = getStorage();
    const bucket = storage.bucket();
    
    for (const url of documentUrls) {
      try {
        // Extract file path from URL
        let filePath;
        if (url.includes('firebasestorage.googleapis.com')) {
          // Parse URL like: https://firebasestorage.googleapis.com/v0/b/bucket/o/path%2Fto%2Ffile?alt=media&token=...
          const urlParts = url.split('/o/');
          if (urlParts.length > 1) {
            const pathPart = urlParts[1].split('?')[0];
            filePath = decodeURIComponent(pathPart);
          }
        } else if (url.includes('gs://')) {
          // Parse gs://bucket/path/to/file
          const urlParts = url.split('/');
          filePath = urlParts.slice(3).join('/');
        }
        
        if (filePath) {
          const file = bucket.file(filePath);
          const [exists] = await file.exists();
          if (exists) {
            await file.delete();
            console.log(`Deleted file: ${filePath}`);
          }
        }
      } catch (fileError) {
        console.error(`Error deleting file ${url}:`, fileError);
        // Continue with other files even if one fails
      }
    }
    
    // Delete the service request document from Firestore
    await serviceRequestRef.delete();
    
    res.json({ 
      message: 'Service request and associated documents deleted successfully',
      deletedDocuments: documentUrls.length
    });
    
  } catch (error) {
    console.error('Error deleting service request:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
