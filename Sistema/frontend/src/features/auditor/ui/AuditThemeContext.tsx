import React, { createContext, useContext } from 'react';

export type AuditAccentTheme = 'logueo' | 'mapeo';

const AuditThemeContext = createContext<AuditAccentTheme>('logueo');

export function AuditThemeProvider({
    theme,
    children,
}: {
    theme: AuditAccentTheme;
    children: React.ReactNode;
}) {
    return (
        <AuditThemeContext.Provider value={theme}>
            {children}
        </AuditThemeContext.Provider>
    );
}

export function useAuditTheme(): AuditAccentTheme {
    return useContext(AuditThemeContext);
}
