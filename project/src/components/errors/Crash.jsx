import { Component } from 'react';
import PixelIcon from '../ui/PixelIcon';
import ErrorPage from './ErrorPage';

/** Catches a crash anywhere in the game, which would otherwise leave an empty page. */
export default class Crash extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error: error ?? new Error('Unknown error') };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <ErrorPage alone code="@OPS" mood="broken" title="The clock fell apart" text="The game ran into a problem and had to stop. This run is over, but your best scores are safe." details={String(error?.message || error)}>
        <button className="btn btn--go" type="button" onClick={() => window.location.reload()}><PixelIcon name="again" size={20} /> Reload the game</button>
      </ErrorPage>
    );
  }
}
