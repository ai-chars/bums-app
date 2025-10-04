import React, { useCallback } from 'react';
import { Router, Link as WouterLink, useLocation } from 'wouter';
import { flushSync } from 'react-dom';

// Custom router wrapper that handles view transitions
export const TransitionRouter: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <Router>{children}</Router>;
};

// Custom hook for programmatic navigation with transitions
export const useTransitionRouter = () => {
  const [location, navigate] = useLocation();

  const transitionNavigate = useCallback((to: string, options?: { replace?: boolean; state?: any }) => {
    if (!document.startViewTransition) {
      navigate(to, options);
      return;
    }
    document.startViewTransition(() => {
      flushSync(() => {
        navigate(to, options);
      });
    });
  }, [navigate]);

  return { navigate: transitionNavigate, location, state: window.history.state?.usr };
};

// Custom Link component with view transitions
interface TransitionLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  children: React.ReactNode;
}

export const TransitionLink: React.FC<TransitionLinkProps> = ({ to, children, onClick, ...props }) => {
  const { navigate } = useTransitionRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (onClick) {
      onClick(e);
    }
    navigate(to, { state: props.state });
  };

  return (
    <WouterLink to={to} onClick={handleClick} {...props}>
      {children}
    </WouterLink>
  );
};
