import React from 'react';
import { useNavigate } from 'react-router-dom';
import './NotFound.scss';

const NotFound: React.FC = () => {
  const nav = useNavigate();
  return (
    <div className="not-found">
      <h1 className="nf-code">404</h1>
      <p className="nf-sub">Page Not Found</p>
      <button className="nf-btn" onClick={() => nav('/')}>Back to Home</button>
    </div>
  );
};

export default NotFound;
