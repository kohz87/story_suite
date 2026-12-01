// A module that hands a stack to a party member, as the built-in party rules still do. The reader's own Give no longer does.
export const HAND = {
    id: 'zz-hand', name: 'zz hand', version: '0.0.0',
    commands: { 'zz.hand': (ctx, payload) => ctx.call('inventory.transfer', payload) },
};
