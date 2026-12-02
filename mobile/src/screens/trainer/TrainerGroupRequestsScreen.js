import React from 'react';
import { TrainerGroupRequestsList } from './TrainerGroupRequestsList';

export default function TrainerGroupRequestsScreen({ route }) {
  return <TrainerGroupRequestsList sessionId={route?.params?.sessionId} />;
}
