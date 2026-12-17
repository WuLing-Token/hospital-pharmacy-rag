import React from 'react';
import { SafetyCertificateOutlined } from '@ant-design/icons';
import { Tag } from 'antd';

interface Props {
  compact?: boolean;
}

export const DisclaimerBanner: React.FC<Props> = ({ compact }) => {
  return (
    <div className="disclaimer-banner" role="alert" aria-label="医疗安全免责声明">
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
          flexWrap: 'wrap',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: 1, minWidth: 260 }}>
          <SafetyCertificateOutlined
            style={{ color: '#d97706', fontSize: compact ? 18 : 22, marginTop: 2, flexShrink: 0 }}
          />
          <div>
            <div style={{ fontWeight: 700, color: '#92400e', fontSize: compact ? 13 : 14 }}>
              医疗安全免责声明 · 仅依据医院药房已录入说明书回答
            </div>
            <div style={{ color: '#78350f', fontSize: compact ? 12 : 13, lineHeight: 1.55, marginTop: 2 }}>
              本系统回答严格受限于医院药房已审核录入的药品说明书片段，仅供临床用药参考与患者科普，
              <strong>不构成疾病诊断、处方开具或个体化诊疗意见</strong>
              。如涉及孕妇、哺乳期、婴幼儿、严重肝肾功能异常、急危重症症状或未收录药品，请立即咨询医院药房执业药师或前往门诊/急诊就医。
            </div>
          </div>
        </div>
        <Tag color="warning" style={{ margin: 0, fontWeight: 600 }}>
          循证约束模式 · 严禁超说明书编造
        </Tag>
      </div>
    </div>
  );
};
