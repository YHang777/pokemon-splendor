import React from 'react';
import styled from 'styled-components';

const TokenContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const TokenGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.25rem;
  position: relative;
`;

const Token = styled.div`
  width: ${props => props.size || '32px'};
  height: ${props => props.size || '32px'};
  border-radius: 50%;
  background: ${props => getTokenColor(props.tokenType)};
  border: 2px solid ${props => getTokenBorderColor(props.tokenType)};
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: bold;
  font-size: ${props => props.size === '24px' ? '0.7rem' : '0.8rem'};
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  cursor: ${props => props.clickable ? 'pointer' : 'default'};
  transition: all 0.2s ease;
  position: relative;
  
  &:hover {
    ${props => props.clickable && `
      transform: scale(1.1);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
    `}
  }
  
  ${props => props.selected && `
    border-color: #ffd700;
    box-shadow: 0 0 15px rgba(255, 215, 0, 0.6);
  `}
`;

const TokenCount = styled.div`
  position: absolute;
  top: -8px;
  right: -8px;
  background: #333;
  color: white;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: bold;
  border: 2px solid white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
`;

const TokenLabel = styled.div`
  font-size: 0.8rem;
  color: #666;
  font-weight: bold;
  text-transform: capitalize;
  min-width: 40px;
  text-align: center;
`;

const SupplyContainer = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
  gap: 1rem;
  padding: 1rem;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 12px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
`;

const SupplyGroup = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
`;

const SupplyCount = styled.div`
  font-size: 1.2rem;
  font-weight: bold;
  color: #333;
`;

// Helper functions for token colors
function getTokenColor(tokenType) {
  const colors = {
    poke: 'linear-gradient(135deg, #ff4444 0%, #cc3333 100%)',
    great: 'linear-gradient(135deg, #4444ff 0%, #3333cc 100%)',
    ultra: 'linear-gradient(135deg, #333333 0%, #111111 100%)',
    heal: 'linear-gradient(135deg, #44ff44 0%, #33cc33 100%)',
    quick: 'linear-gradient(135deg, #ffff44 0%, #cccc33 100%)',
    master: 'linear-gradient(135deg, #8844ff 0%, #6633cc 100%)'
  };
  return colors[tokenType] || '#666';
}

function getTokenBorderColor(tokenType) {
  const colors = {
    poke: '#cc3333',
    great: '#3333cc',
    ultra: '#555555',
    heal: '#33cc33',
    quick: '#cccc33',
    master: '#6633cc'
  };
  return colors[tokenType] || '#444';
}

function getTokenSymbol(tokenType) {
  const symbols = {
    poke: 'P',
    great: 'G',
    ultra: 'U',
    heal: 'H',
    quick: 'Q',
    master: 'M'
  };
  return symbols[tokenType] || '?';
}

function getTokenName(tokenType) {
  const names = {
    poke: 'Poké Ball',
    great: 'Great Ball',
    ultra: 'Ultra Ball',
    heal: 'Heal Ball',
    quick: 'Quick Ball',
    master: 'Master Ball'
  };
  return names[tokenType] || tokenType;
}

// Player token display component
export function PlayerTokens({ tokens, size = '32px', showLabels = false, onTokenClick }) {
  const tokenTypes = ['poke', 'great', 'ultra', 'heal', 'quick', 'master'];
  
  return (
    <TokenContainer>
      {tokenTypes.map(tokenType => {
        const count = tokens[tokenType] || 0;
        if (count === 0 && !showLabels) return null;
        
        return (
          <TokenGroup key={tokenType}>
            <Token
              tokenType={tokenType}
              size={size}
              clickable={!!onTokenClick}
              onClick={() => onTokenClick && onTokenClick(tokenType)}
            >
              {getTokenSymbol(tokenType)}
              {count > 1 && <TokenCount>{count}</TokenCount>}
            </Token>
            {showLabels && (
              <TokenLabel>{tokenType}</TokenLabel>
            )}
          </TokenGroup>
        );
      })}
    </TokenContainer>
  );
}

// Token supply display component
export function TokenSupply({ supply, onTokenClick, selectedTokens = [] }) {
  const tokenTypes = ['poke', 'great', 'ultra', 'heal', 'quick', 'master'];
  
  return (
    <SupplyContainer>
      {tokenTypes.map(tokenType => {
        const count = supply[tokenType] || 0;
        const isSelected = selectedTokens.includes(tokenType);
        
        return (
          <SupplyGroup key={tokenType}>
            <Token
              tokenType={tokenType}
              size="40px"
              clickable={count > 0 && !!onTokenClick}
              selected={isSelected}
              onClick={() => count > 0 && onTokenClick && onTokenClick(tokenType)}
            >
              {getTokenSymbol(tokenType)}
            </Token>
            <SupplyCount style={{ color: count === 0 ? '#ccc' : '#333' }}>
              {count}
            </SupplyCount>
            <TokenLabel>{getTokenName(tokenType)}</TokenLabel>
          </SupplyGroup>
        );
      })}
    </SupplyContainer>
  );
}

// Single token component
export function SingleToken({ 
  tokenType, 
  count = 1, 
  size = '32px', 
  clickable = false, 
  selected = false,
  onClick 
}) {
  return (
    <Token
      tokenType={tokenType}
      size={size}
      clickable={clickable}
      selected={selected}
      onClick={onClick}
    >
      {getTokenSymbol(tokenType)}
      {count > 1 && <TokenCount>{count}</TokenCount>}
    </Token>
  );
}

// Ball bonuses display
export function BallBonuses({ bonuses, size = '24px' }) {
  const tokenTypes = ['poke', 'great', 'ultra', 'heal', 'quick'];
  
  return (
    <TokenContainer>
      {tokenTypes.map(tokenType => {
        const count = bonuses[tokenType] || 0;
        if (count === 0) return null;
        
        return (
          <TokenGroup key={tokenType}>
            <Token tokenType={tokenType} size={size}>
              {getTokenSymbol(tokenType)}
              <TokenCount>{count}</TokenCount>
            </Token>
          </TokenGroup>
        );
      })}
    </TokenContainer>
  );
}

export default { PlayerTokens, TokenSupply, SingleToken, BallBonuses };