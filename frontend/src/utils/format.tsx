import { App } from 'antd';
import type { MessageInstance } from 'antd/es/message/interface';
import dayjs from 'dayjs';

let messageApi: MessageInstance | null = null;

export const AntdContextRegistrar: React.FC = () => {
  const { message } = App.useApp();
  messageApi = message;
  return null;
};

export const notify = {
  success: (content: string) => messageApi?.success(content),
  error: (content: string) => messageApi?.error(content),
  warning: (content: string) => messageApi?.warning(content),
  info: (content: string) => messageApi?.info(content),
};

export function formatTime(val?: string | null): string {
  if (!val) return '—';
  const d = dayjs(val);
  return d.isValid() ? d.format('YYYY-MM-DD HH:mm:ss') : val;
}

export const FEEDBACK_CATEGORY_MAP: Record<string, string> = {
  ACCURATE: '回答准确',
  INCOMPLETE: '不够完整',
  INCORRECT_INSERT: '说明书疑义',
  MISSING_DRUG: '缺失药品',
  OTHER: '其他建议',
};

export const FEEDBACK_STATUS_MAP: Record<string, { label: string; color: string }> = {
  OPEN: { label: '待处理', color: 'warning' },
  REVIEWED: { label: '已审核', color: 'processing' },
  RESOLVED: { label: '已解决', color: 'success' },
};
