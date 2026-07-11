/**
 * 医生端服务
 * 处理转诊流程、患者授权、医生工作台、情绪轨迹、生态修复处方
 */

const { STORAGE_KEYS, RISK_LEVELS, EMOTION_CN } = require('../utils/constants');
const { createLogger } = require('../utils/logger');
const { storage } = require('../utils/storage');

const logger = createLogger('DOCTOR');

function generateId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function generateConsentLetter(studentId, riskLevel) {
  const letters = {
    high: `亲爱的岛屿守护者，\n\n你的岛屿雨下得太久了，我们联系了远方灯塔的生态专家，愿意让他来看看你的树吗？\n\n—— 护林员老师`,
    medium: `亲爱的岛屿守护者，\n\n最近你的岛屿有些云层聚集，远方的生态专家可以提供一些建议，你愿意让他看看吗？\n\n—— 护林员老师`,
    low: `亲爱的岛屿守护者，\n\n你的岛屿整体状况良好，如果有需要，生态专家随时可以提供帮助。\n\n—— 护林员老师`
  };
  return letters[riskLevel] || letters.medium;
}

function generateAiAnalysis(days, stormDays, quakeDays, avgVitality, student) {
  const risk = student.riskLevel || 'low';
  let analysis = `AI 基于过去 ${days.length} 天的心理气象数据完成分析：`;

  if (risk === 'high') {
    analysis += `该学生当前处于高风险状态，情绪岛屿频繁出现“雷暴”天气（${stormDays} 天），生命意志均值 ${avgVitality}，显著低于健康水平。`;
  } else if (risk === 'medium') {
    analysis += `该学生近期情绪波动明显，出现 ${stormDays} 天雷暴与 ${quakeDays} 次地震预警，生命意志均值 ${avgVitality}，建议持续关注。`;
  } else {
    analysis += `该学生心理状态总体平稳，雷暴天数 ${stormDays}，地震预警 ${quakeDays} 次，生命意志均值 ${avgVitality}，保持现有支持即可。`;
  }

  if (quakeDays > 0) {
    analysis += ` 值得注意的是，数据中检测到 ${quakeDays} 次极端情绪/自残倾向信号，建议医生优先介入评估。`;
  }

  if (avgVitality < 40) {
    analysis += ` 生命意志偏低，提示学生内在动力不足，可结合认知行为疗法与校园心理支持进行干预。`;
  } else if (avgVitality > 75) {
    analysis += ` 生命意志良好，说明学生仍具备较强的心理复原力。`;
  }

  analysis += ` 以上为 AI 脱敏气象报告，详细诊断需学生授权后查看情绪轨迹与日记内容。`;
  return analysis;
}

function generateWeatherReport(student) {
  const timeline = getEmotionTimeline(student.id);
  const days = timeline.slice(-30);
  const stormDays = days.filter(d => d.riskLevel === 'high').length;
  const quakeDays = days.filter(d => d.event && /自残|自杀|绝望|不想活/.test(d.event)).length;
  const avgVitality = days.length ? Math.round(days.reduce((a, b) => a + b.vitality, 0) / days.length) : student.vitality;

  return {
    islandId: student.id,
    anonymousId: `岛屿-${student.id}`,
    periodDays: days.length,
    stormDays,
    quakeDays,
    avgVitality,
    summary: `该岛屿在过去${days.length}天内经历了${stormDays}天雷暴${stormDays > 0 ? '（重度抑郁倾向）' : ''}${quakeDays > 0 ? `，伴随${quakeDays}次地震预警（极端情绪/自残倾向）` : ''}。`,
    treeState: student.riskLevel === 'high' ? '枯萎' : student.riskLevel === 'medium' ? '泛黄' : '葱郁',
    foxStatus: stormDays > 5 ? '小狐狸的安抚已显吃力' : '小狐狸仍在陪伴',
    aiAnalysis: generateAiAnalysis(days, stormDays, quakeDays, avgVitality, student),
    generatedAt: new Date().toISOString()
  };
}

function getEmotionTimeline(studentId) {
  const timelines = storage.get(STORAGE_KEYS.EMOTION_TIMELINE, []);
  const found = timelines.find(t => t.studentId === studentId);
  if (found) return found.timeline;

  // 模拟 30 天情绪轨迹
  const timeline = [];
  const baseDate = new Date();
  baseDate.setDate(baseDate.getDate() - 30);

  for (let i = 0; i < 30; i++) {
    const date = new Date(baseDate);
    date.setDate(date.getDate() + i);
    const r = Math.random();
    const riskLevel = r > 0.85 ? 'high' : r > 0.55 ? 'medium' : 'low';
    const vitality = riskLevel === 'high' ? Math.floor(20 + Math.random() * 30) :
                       riskLevel === 'medium' ? Math.floor(45 + Math.random() * 30) :
                       Math.floor(70 + Math.random() * 25);
    const emotionKeys = ['happy', 'calm', 'sad', 'anxious'];
    const emotion = riskLevel === 'high' ? 'sad' : riskLevel === 'medium' ? 'anxious' : emotionKeys[Math.floor(Math.random() * emotionKeys.length)];

    timeline.push({
      date: date.toISOString().split('T')[0],
      emotion,
      riskLevel,
      vitality,
      event: riskLevel === 'high' ? '日记情绪较低落' : riskLevel === 'medium' ? '学业压力较大' : '状态平稳'
    });
  }

  timelines.push({ studentId, timeline });
  storage.set(STORAGE_KEYS.EMOTION_TIMELINE, timelines);
  return timeline;
}

function createReferral(req, res, next) {
  try {
    const { student_id, teacher_id, reason, risk_level } = req.body;
    if (!student_id) {
      return res.status(400).json({ success: false, error: { code: 1001, message: '学生ID不能为空' } });
    }

    const classForest = storage.get(STORAGE_KEYS.CLASS_FOREST, []);
    const student = classForest.find(s => s.id === student_id);
    if (!student) {
      return res.status(404).json({ success: false, error: { code: 2002, message: '学生未找到' } });
    }

    const referralId = generateId('REF');
    const referral = {
      id: referralId,
      studentId: student_id,
      teacherId: teacher_id || 'T-01',
      status: 'pending_student_consent',
      riskLevel: risk_level || student.riskLevel,
      reason: reason || '教师发现高危迹象',
      consentLetter: generateConsentLetter(student_id, risk_level || student.riskLevel),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authorizedAt: null,
      doctorViewedAt: null,
      prescriptionId: null
    };

    storage.push(STORAGE_KEYS.REFERRALS, referral);
    logger.info('Referral created', { referralId, studentId: student_id });

    res.json({ success: true, referral });
  } catch (error) {
    next(error);
  }
}

function getStudentReferrals(req, res, next) {
  try {
    const { student_id } = req.params;
    const referrals = storage.get(STORAGE_KEYS.REFERRALS, [])
      .filter(r => r.studentId === student_id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ success: true, referrals });
  } catch (error) {
    next(error);
  }
}

function handleConsent(req, res, next) {
  try {
    const { referral_id } = req.params;
    const { authorized } = req.body;

    const referrals = storage.get(STORAGE_KEYS.REFERRALS, []);
    const idx = referrals.findIndex(r => r.id === referral_id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: { code: 2002, message: '转诊记录未找到' } });
    }

    referrals[idx].status = authorized ? 'student_approved' : 'student_declined';
    referrals[idx].updatedAt = new Date().toISOString();
    if (authorized) {
      referrals[idx].authorizedAt = new Date().toISOString();
    }
    storage.set(STORAGE_KEYS.REFERRALS, referrals);

    if (authorized) {
      const auths = storage.get(STORAGE_KEYS.PATIENT_AUTHORIZATIONS, []);
      auths.push({
        studentId: referrals[idx].studentId,
        referralId: referral_id,
        authorized: true,
        authorizedAt: new Date().toISOString()
      });
      storage.set(STORAGE_KEYS.PATIENT_AUTHORIZATIONS, auths);
    }

    logger.info('Referral consent handled', { referralId: referral_id, authorized });
    res.json({ success: true, referral: referrals[idx] });
  } catch (error) {
    next(error);
  }
}

function getDoctorDashboard(req, res, next) {
  try {
    const referrals = storage.get(STORAGE_KEYS.REFERRALS, []);
    const classForest = storage.get(STORAGE_KEYS.CLASS_FOREST, []);

    // 已授权的患者列表
    const approvedReferrals = referrals.filter(r => r.status === 'student_approved' || r.status === 'doctor_viewed' || r.status === 'completed');
    const pendingReferrals = referrals.filter(r => r.status === 'pending_student_consent');

    const patients = approvedReferrals.map(r => {
      const student = classForest.find(s => s.id === r.studentId) || {};
      return {
        referralId: r.id,
        studentId: r.studentId,
        riskLevel: r.riskLevel,
        status: r.status,
        vitality: student.vitality || 0,
        lastActive: student.lastActive || r.updatedAt,
        hasPrescription: !!r.prescriptionId
      };
    });

    const highRiskCount = patients.filter(p => p.riskLevel === 'high').length;

    res.json({
      success: true,
      summary: {
        totalPatients: patients.length,
        highRiskCount,
        pendingConsents: pendingReferrals.length,
        completedToday: referrals.filter(r => r.status === 'completed' && r.updatedAt.startsWith(new Date().toISOString().split('T')[0])).length
      },
      patients,
      pendingReferrals
    });
  } catch (error) {
    next(error);
  }
}

function getPatientDetail(req, res, next) {
  try {
    const { student_id } = req.params;
    const classForest = storage.get(STORAGE_KEYS.CLASS_FOREST, []);
    const student = classForest.find(s => s.id === student_id);
    if (!student) {
      return res.status(404).json({ success: false, error: { code: 2002, message: '学生未找到' } });
    }

    // 检查是否已授权
    const referrals = storage.get(STORAGE_KEYS.REFERRALS, []);
    const authorized = referrals.some(r => r.studentId === student_id && r.status !== 'pending_student_consent' && r.status !== 'student_declined');

    if (!authorized) {
      return res.status(403).json({
        success: false,
        error: { code: 1002, message: '学生尚未授权，仅可查看气象报告' },
        weatherReport: generateWeatherReport(student)
      });
    }

    // 标记医生已查看
    const idx = referrals.findIndex(r => r.studentId === student_id && r.status === 'student_approved');
    if (idx !== -1) {
      referrals[idx].status = 'doctor_viewed';
      referrals[idx].doctorViewedAt = new Date().toISOString();
      referrals[idx].updatedAt = new Date().toISOString();
      storage.set(STORAGE_KEYS.REFERRALS, referrals);
    }

    const prescriptions = storage.get(STORAGE_KEYS.DOCTOR_PRESCRIPTIONS, [])
      .filter(p => p.studentId === student_id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      student,
      weatherReport: generateWeatherReport(student),
      timeline: getEmotionTimeline(student_id),
      prescriptions
    });
  } catch (error) {
    next(error);
  }
}

function createPrescription(req, res, next) {
  try {
    const { referral_id, student_id, doctor_id, title, content, medical_advice, hospital_link, hotline } = req.body;
    if (!student_id || !content) {
      return res.status(400).json({ success: false, error: { code: 1001, message: '学生ID和处方内容不能为空' } });
    }

    const prescriptionId = generateId('PRE');
    const prescription = {
      id: prescriptionId,
      referralId: referral_id || null,
      studentId,
      doctorId: doctor_id || 'D-01',
      title: title || '生态修复处方',
      content,
      medicalAdvice: medical_advice || '',
      hospitalLink: hospital_link || '',
      hotline: hotline || '400-161-9995',
      createdAt: new Date().toISOString()
    };

    storage.push(STORAGE_KEYS.DOCTOR_PRESCRIPTIONS, prescription);

    // 更新转诊状态
    if (referral_id) {
      const referrals = storage.get(STORAGE_KEYS.REFERRALS, []);
      const idx = referrals.findIndex(r => r.id === referral_id);
      if (idx !== -1) {
        referrals[idx].prescriptionId = prescriptionId;
        referrals[idx].status = 'completed';
        referrals[idx].updatedAt = new Date().toISOString();
        storage.set(STORAGE_KEYS.REFERRALS, referrals);
      }
    }

    logger.info('Prescription created', { prescriptionId, studentId });
    res.json({ success: true, prescription });
  } catch (error) {
    next(error);
  }
}

function getPrescription(req, res, next) {
  try {
    const { student_id } = req.params;
    const prescriptions = storage.get(STORAGE_KEYS.DOCTOR_PRESCRIPTIONS, [])
      .filter(p => p.studentId === student_id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ success: true, prescriptions });
  } catch (error) {
    next(error);
  }
}

function getAllWeatherReports(req, res, next) {
  try {
    const classForest = storage.get(STORAGE_KEYS.CLASS_FOREST, []);
    const riskTextMap = { high: '高危', medium: '中危', low: '低风险' };

    const reports = classForest.map(student => {
      const report = generateWeatherReport(student);
      return {
        studentId: student.id,
        riskLevel: student.riskLevel || 'low',
        riskText: riskTextMap[student.riskLevel] || '低风险',
        anonymousId: report.anonymousId,
        periodDays: report.periodDays,
        stormDays: report.stormDays,
        quakeDays: report.quakeDays,
        avgVitality: report.avgVitality,
        summary: report.summary,
        treeState: report.treeState,
        foxStatus: report.foxStatus,
        aiAnalysis: report.aiAnalysis,
        generatedAt: report.generatedAt
      };
    }).sort((a, b) => {
      const order = { high: 0, medium: 1, low: 2 };
      return (order[a.riskLevel] ?? 99) - (order[b.riskLevel] ?? 99);
    });

    res.json({ success: true, reports });
  } catch (error) {
    next(error);
  }
}

// 漂流瓶社区
function getBottles(req, res, next) {
  try {
    const bottles = storage.get(STORAGE_KEYS.BOTTLE_MESSAGES, []);
    res.json({ success: true, bottles });
  } catch (error) {
    next(error);
  }
}

function createBottle(req, res, next) {
  try {
    const { author_id, content, type, mood } = req.body;
    if (!content) {
      return res.status(400).json({ success: false, error: { code: 1001, message: '内容不能为空' } });
    }

    const bottle = {
      id: generateId('BTL'),
      authorId: author_id || 'anonymous',
      content,
      type: type || 'bottle',
      mood: mood || 'neutral',
      hugs: 0,
      replies: [],
      createdAt: new Date().toISOString()
    };

    storage.push(STORAGE_KEYS.BOTTLE_MESSAGES, bottle);
    res.json({ success: true, bottle });
  } catch (error) {
    next(error);
  }
}

function hugBottle(req, res, next) {
  try {
    const { bottle_id } = req.params;
    const bottles = storage.get(STORAGE_KEYS.BOTTLE_MESSAGES, []);
    const idx = bottles.findIndex(b => b.id === bottle_id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: { code: 2002, message: '漂流瓶未找到' } });
    }

    bottles[idx].hugs += 1;
    storage.set(STORAGE_KEYS.BOTTLE_MESSAGES, bottles);
    res.json({ success: true, bottle: bottles[idx] });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createReferral,
  getStudentReferrals,
  handleConsent,
  getDoctorDashboard,
  getPatientDetail,
  createPrescription,
  getPrescription,
  getAllWeatherReports,
  getBottles,
  createBottle,
  hugBottle,
  generateWeatherReport,
  getEmotionTimeline
};
