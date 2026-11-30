import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';
import { sidebarSlot } from '@/components/sidebar';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  return (
    <DocsLayout tree={source.getPageTree()} slots={{ sidebar: sidebarSlot }} {...baseOptions()}>
      {children}
    </DocsLayout>
  );
}
