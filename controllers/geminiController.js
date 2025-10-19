import { GoogleGenerativeAI } from '@google/generative-ai';
import Report from '../models/Report.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export const analyzeReport = async (req, res) => {
  try {
    const { text, imageUrl, reportId } = req.body;

    if (!text && !imageUrl && !reportId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide text, imageUrl, or reportId for analysis'
      });
    }

    let analysisContent = '';
    let reportData = null;

    // If reportId is provided, fetch report data
    if (reportId) {
      reportData = await Report.findOne({
        _id: reportId,
        uploadedBy: req.user._id,
        isActive: true
      });

      if (!reportData) {
        return res.status(404).json({
          success: false,
          message: 'Report not found'
        });
      }

      analysisContent = `
        Medical Report Analysis Request:
        
        Report Title: ${reportData.title}
        Report Type: ${reportData.reportType}
        Report Date: ${reportData.reportDate}
        Hospital: ${reportData.hospital}
        Doctor: ${reportData.doctor}
        Priority: ${reportData.priority}
        Notes: ${reportData.notes}
        
        Please analyze this medical report and provide:
        1. A concise summary of key findings
        2. Important observations and abnormalities
        3. Potential health implications
        4. Recommended next steps or consultations
        5. Any urgent attention needed
        
        Format the response in a clear, structured manner suitable for a patient to understand.
      `;
    } else if (text) {
      analysisContent = `
        Medical Text Analysis Request:
        
        Text to analyze: ${text}
        
        Please analyze this medical information and provide:
        1. Key insights and observations
        2. Potential health implications
        3. Recommended actions or consultations
        4. Any concerning patterns or symptoms
        
        Provide the response in a patient-friendly, structured format.
      `;
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

    const prompt = analysisContent;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const analysis = response.text();

    // If analyzing a report, save the AI insights
    if (reportData) {
      // Parse the AI response to extract structured data
      const insights = parseAIResponse(analysis);
      
      reportData.aiInsights = {
        summary: insights.summary || analysis.substring(0, 500),
        keyFindings: insights.keyFindings || [],
        recommendations: insights.recommendations || [],
        riskLevel: insights.riskLevel || 'low',
        analyzedAt: new Date()
      };
      
      await reportData.save();
    }

    res.json({
      success: true,
      message: 'Analysis completed successfully',
      data: {
        analysis,
        reportId: reportData?._id,
        analyzedAt: new Date()
      }
    });
  } catch (error) {
    console.error('Gemini analysis error:', error);
    
    if (error.message.includes('API key')) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Gemini API key'
      });
    }

    if (error.message.includes('quota')) {
      return res.status(429).json({
        success: false,
        message: 'API quota exceeded. Please try again later.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error during AI analysis'
    });
  }
};

// Helper function to parse AI response into structured data
const parseAIResponse = (analysis) => {
  const insights = {
    summary: '',
    keyFindings: [],
    recommendations: [],
    riskLevel: 'low'
  };

  try {
    // Simple parsing logic - you can enhance this based on your needs
    const lines = analysis.split('\n').filter(line => line.trim());
    
    lines.forEach(line => {
      const lowerLine = line.toLowerCase();
      
      if (lowerLine.includes('summary') || lowerLine.includes('overview')) {
        insights.summary = line;
      }
      
      if (lowerLine.includes('finding') || lowerLine.includes('observation')) {
        insights.keyFindings.push(line);
      }
      
      if (lowerLine.includes('recommend') || lowerLine.includes('suggest')) {
        insights.recommendations.push(line);
      }
      
      if (lowerLine.includes('urgent') || lowerLine.includes('critical') || lowerLine.includes('emergency')) {
        insights.riskLevel = 'high';
      } else if (lowerLine.includes('elevated') || lowerLine.includes('concern')) {
        insights.riskLevel = 'medium';
      }
    });

    // If no summary found, use first few lines
    if (!insights.summary && lines.length > 0) {
      insights.summary = lines.slice(0, 3).join(' ');
    }

  } catch (parseError) {
    console.error('Error parsing AI response:', parseError);
    insights.summary = analysis.substring(0, 500);
  }

  return insights;
};

export const getReportAnalysis = async (req, res) => {
  try {
    const report = await Report.findOne({
      _id: req.params.reportId,
      uploadedBy: req.user._id,
      isActive: true
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    if (!report.aiInsights) {
      return res.status(404).json({
        success: false,
        message: 'No AI analysis found for this report'
      });
    }

    res.json({
      success: true,
      data: {
        analysis: report.aiInsights
      }
    });
  } catch (error) {
    console.error('Get report analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching analysis'
    });
  }
};