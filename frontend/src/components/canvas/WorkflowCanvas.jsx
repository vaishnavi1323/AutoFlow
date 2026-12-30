import { useCallback } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { TriggerNode } from './TriggerNode';
import { ActionNode } from './ActionNode';
import { useTheme } from '../../context/ThemeContext';

const nodeTypes = {
  trigger: TriggerNode,
  action: ActionNode,
};

export function WorkflowCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onDropNode,
  onSelectNode,
}) {
  const { screenToFlowPosition } = useReactFlow();
  const { isDark } = useTheme();

  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData('application/autoflow-node');
      if (!raw) return;
      try {
        const { nodeType, subType } = JSON.parse(raw);
        const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
        onDropNode(nodeType, subType, position);
      } catch {
        // Ignore invalid drops
      }
    },
    [screenToFlowPosition, onDropNode]
  );

  return (
    <div className="h-full w-full bg-af-bg">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onNodeClick={(_evt, node) => onSelectNode(node.id)}
        onPaneClick={() => onSelectNode(null)}
        fitView
        fitViewOptions={{ padding: 0.32 }}
        deleteKeyCode={['Backspace', 'Delete']}
        defaultEdgeOptions={{
          animated: true,
          style: { stroke: isDark ? '#C8F169' : '#243C35', strokeWidth: 2.2 },
        }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1.4}
          color={isDark ? 'rgba(200,241,105,0.16)' : 'rgba(36,60,53,0.18)'}
        />
        <Controls position="bottom-left" />
        <MiniMap
          position="bottom-right"
          nodeColor={(n) => (n.type === 'trigger' ? (isDark ? '#C8F169' : '#243C35') : '#B87352')}
          maskColor={isDark ? 'rgba(16,17,20,0.72)' : 'rgba(242,240,233,0.75)'}
          style={{
            backgroundColor: isDark ? '#15171B' : '#FBFAF6',
            border: isDark ? '1px solid rgba(234,232,222,0.12)' : '1px solid rgba(32,36,33,0.16)',
            borderRadius: 10,
          }}
        />
      </ReactFlow>
    </div>
  );
}
